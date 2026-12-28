const express = require('express');
const db = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const TIME_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

function getCoach(userId) {
  return db.prepare('SELECT id, name FROM coaches WHERE user_id = ?').get(userId);
}

function parseDays(value) {
  try {
    const days = JSON.parse(value || '[]');
    return Array.isArray(days) ? days : [];
  } catch {
    return [];
  }
}

function getPreferences(userId) {
  const row = db.prepare('SELECT * FROM coach_preferences WHERE user_id = ?').get(userId);
  if (!row) return null;
  return { ...row, preferred_days: parseDays(row.preferred_days) };
}

function localDateString(date) {
  const pad = (value) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function addMinutes(time, minutes) {
  const [hours, mins] = time.split(':').map(Number);
  const total = hours * 60 + mins + minutes;
  return `${String(Math.floor(total / 60) % 24).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

function overlaps(start, end, otherStart, otherEnd) {
  // An event without a time is treated as an all-day conflict.
  if (!otherStart || !otherEnd) return true;
  return !(end <= otherStart || start >= otherEnd);
}

function validatePreferences(body) {
  const days = body.preferred_days;
  if (!Array.isArray(days) || days.length > 7 || days.some(day => !Number.isInteger(day) || day < 0 || day > 6)) {
    return { error: 'Preferred days must be an array of weekday numbers from 0 to 6.' };
  }

  const start = body.preferred_start_time || null;
  const end = body.preferred_end_time || null;
  if ((start && !TIME_PATTERN.test(start)) || (end && !TIME_PATTERN.test(end))) {
    return { error: 'Preferred times must use HH:MM format.' };
  }
  if (Boolean(start) !== Boolean(end)) {
    return { error: 'Provide both a preferred start and end time, or leave both blank.' };
  }
  if (start && end && end <= start) {
    return { error: 'Preferred end time must be after the start time.' };
  }

  if (body.preferred_location != null && typeof body.preferred_location !== 'string') {
    return { error: 'Preferred location must be text.' };
  }
  const location = (body.preferred_location || '').trim();
  if (location.length > 255) {
    return { error: 'Preferred location must be 255 characters or fewer.' };
  }

  return {
    value: {
      days: [...new Set(days)].sort((a, b) => a - b),
      start,
      end,
      location: location || null
    }
  };
}

function canViewEvents(userId, role) {
  if (role === 'admin') return true;
  const permission = db.prepare(
    'SELECT can_view FROM user_permissions WHERE user_id = ? AND resource = ?'
  ).get(userId, 'events');
  return Boolean(permission?.can_view);
}

function buildSuggestions(preferences, games, events, settings) {
  if (!preferences || preferences.preferred_days.length === 0) return [];

  const defaultDuration = parseInt(settings.default_game_duration, 10) || 90;
  const start = preferences.preferred_start_time || '18:00';
  const end = preferences.preferred_end_time || addMinutes(start, defaultDuration);
  const location = preferences.preferred_location || settings.home_location || 'Evergreen';
  const now = new Date();
  const suggestions = [];

  // Look ahead eight weeks and return at most five open, preference-matching slots.
  for (let offset = 0; offset < 56 && suggestions.length < 5; offset += 1) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
    if (!preferences.preferred_days.includes(date.getDay())) continue;

    const gameDate = localDateString(date);
    const candidateStart = new Date(`${gameDate}T${start}:00`);
    if (candidateStart <= now) continue;

    const hasConflict = games.some(game =>
      game.game_date === gameDate && overlaps(start, end, game.start_time, game.end_time)
    ) || events.some(event =>
      event.event_date === gameDate && overlaps(start, end, event.start_time, event.end_time)
    );
    if (hasConflict) continue;

    suggestions.push({
      game_date: gameDate,
      start_time: start,
      end_time: end,
      location,
      reason: `Matches your preferred ${DAY_NAMES[date.getDay()]}`
    });
  }

  return suggestions;
}

function getScheduleData(userId, role) {
  const coach = getCoach(userId);
  if (!coach) return null;

  const games = db.prepare(`
    SELECT g.*, t.name AS team_name, o.name AS opponent_name,
      o.location AS opponent_location, s.name AS season_name
    FROM games g
    JOIN teams t ON g.team_id = t.id
    JOIN opponents o ON g.opponent_id = o.id
    LEFT JOIN seasons s ON g.season_id = s.id
    WHERE EXISTS (
      SELECT 1 FROM team_coaches tc
      JOIN coaches c ON c.id = tc.coach_id
      WHERE tc.team_id = g.team_id AND c.user_id = ?
    )
    ORDER BY g.game_date, g.start_time
  `).all(userId);

  const events = canViewEvents(userId, role) ? db.prepare(`
    SELECT * FROM calendar_events ORDER BY event_date, start_time
  `).all() : [];
  const preferences = getPreferences(userId);
  const settings = Object.fromEntries(
    db.prepare('SELECT key, value FROM settings').all().map(setting => [setting.key, setting.value])
  );

  return {
    coach: { id: coach.id, name: coach.name },
    games,
    events,
    preferences,
    suggestions: buildSuggestions(preferences, games, events, settings)
  };
}

router.get('/', requireAuth, (req, res) => {
  try {
    const data = getScheduleData(req.session.userId, req.session.userRole);
    if (!data) {
      return res.status(403).json({ error: 'A coach profile is required to view this schedule.' });
    }
    res.json(data);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch coach schedule' });
  }
});

router.put('/preferences', requireAuth, (req, res) => {
  try {
    const coach = getCoach(req.session.userId);
    if (!coach) {
      return res.status(403).json({ error: 'A coach profile is required to save preferences.' });
    }

    const validation = validatePreferences(req.body || {});
    if (validation.error) {
      return res.status(400).json({ error: validation.error });
    }
    const { days, start, end, location } = validation.value;

    db.prepare(`
      INSERT INTO coach_preferences
        (user_id, preferred_days, preferred_start_time, preferred_end_time, preferred_location, updated_at)
      VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
      ON CONFLICT(user_id) DO UPDATE SET
        preferred_days = excluded.preferred_days,
        preferred_start_time = excluded.preferred_start_time,
        preferred_end_time = excluded.preferred_end_time,
        preferred_location = excluded.preferred_location,
        updated_at = CURRENT_TIMESTAMP
    `).run(req.session.userId, JSON.stringify(days), start, end, location);

    res.json({ preferences: getPreferences(req.session.userId) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to save coach preferences' });
  }
});

module.exports = router;
