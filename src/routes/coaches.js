const express = require('express');
const bcrypt = require('bcrypt');
const db = require('../db');
const { requireAuth, requirePermission } = require('../middleware/auth');

const router = express.Router();

router.get('/', requirePermission('coaches', 'view'), (req, res) => {
  try {
    const coaches = db.prepare(`
      SELECT c.*, u.email, u.name as user_name,
        GROUP_CONCAT(t.id || ':' || t.name) as teams
      FROM coaches c
      JOIN users u ON c.user_id = u.id
      LEFT JOIN team_coaches tc ON c.id = tc.coach_id
      LEFT JOIN teams t ON tc.team_id = t.id
      GROUP BY c.id
      ORDER BY c.name
    `).all();
    res.json({ coaches });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch coaches' });
  }
});

// Existing accounts that can be made coaches: any non-pending user who is not
// already a coach, annotated with their family (family adults are users).
router.get('/candidates', requirePermission('coaches', 'create'), (req, res) => {
  try {
    const candidates = db.prepare(`
      SELECT u.id, u.name, u.email, u.phone, f.name AS family_name
      FROM users u
      LEFT JOIN families f ON f.user_id = u.id
      WHERE u.role != 'pending'
        AND u.id NOT IN (SELECT user_id FROM coaches)
      GROUP BY u.id
      ORDER BY u.name
    `).all();
    res.json({ candidates });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch candidates' });
  }
});

router.get('/:id', requirePermission('coaches', 'view'), (req, res) => {
  try {
    const { id } = req.params;
    const coach = db.prepare(`
      SELECT c.*, u.email, u.name as user_name,
        GROUP_CONCAT(t.id || ':' || t.name) as teams
      FROM coaches c
      JOIN users u ON c.user_id = u.id
      LEFT JOIN team_coaches tc ON c.id = tc.coach_id
      LEFT JOIN teams t ON tc.team_id = t.id
      WHERE c.id = ?
      GROUP BY c.id
    `).get(id);

    if (!coach) {
      return res.status(404).json({ error: 'Coach not found' });
    }
    res.json({ coach });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch coach' });
  }
});

// Create a coach from an existing user (`user_id`), or - admin only - from a new
// login account (`email` + `password`).
router.post('/', requirePermission('coaches', 'create'), async (req, res) => {
  try {
    const { user_id, email, password } = req.body;
    let { name, phone } = req.body;
    let userId = user_id;

    if (userId) {
      const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }
      if (user.role === 'pending') {
        return res.status(400).json({ error: 'Approve this user before making them a coach' });
      }
      if (db.prepare('SELECT id FROM coaches WHERE user_id = ?').get(userId)) {
        return res.status(400).json({ error: 'This user is already a coach' });
      }
      name = (name || '').trim() || user.name;
      phone = phone || user.phone;
    } else {
      if (req.session.userRole !== 'admin') {
        return res.status(403).json({ error: 'Only admins can create new accounts; select an existing user' });
      }
      if (!name || !email || !password) {
        return res.status(400).json({ error: 'Name, email, and password are required' });
      }
      const emailLower = email.toLowerCase();
      if (db.prepare('SELECT id FROM users WHERE LOWER(email) = ?').get(emailLower)) {
        return res.status(400).json({ error: 'Email already registered' });
      }
      const passwordHash = await bcrypt.hash(password, 10);
      userId = db.prepare(
        'INSERT INTO users (email, password_hash, role, name, phone) VALUES (?, ?, ?, ?, ?)'
      ).run(emailLower, passwordHash, 'coach', name, phone || null).lastInsertRowid;
    }

    // Never demote an admin who is also coaching.
    db.prepare("UPDATE users SET role = 'coach' WHERE id = ? AND role = 'family'").run(userId);

    const result = db.prepare(
      'INSERT INTO coaches (user_id, name, phone) VALUES (?, ?, ?)'
    ).run(userId, name, phone || null);

    res.json({ coach: { id: result.lastInsertRowid, user_id: userId, name, phone: phone || null } });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create coach' });
  }
});

router.put('/:id', requirePermission('coaches', 'edit'), (req, res) => {
  try {
    const { id } = req.params;
    const { name, phone } = req.body;

    const coach = db.prepare('SELECT * FROM coaches WHERE id = ?').get(id);
    if (!coach) {
      return res.status(404).json({ error: 'Coach not found' });
    }

    if (req.session.userRole !== 'admin' && coach.user_id !== req.session.userId) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    db.prepare(
      'UPDATE coaches SET name = ?, phone = ? WHERE id = ?'
    ).run(name || coach.name, phone || coach.phone, id);

    res.json({ message: 'Coach updated' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update coach' });
  }
});

router.delete('/:id', requirePermission('coaches', 'delete'), (req, res) => {
  try {
    const { id } = req.params;
    const coach = db.prepare('SELECT * FROM coaches WHERE id = ?').get(id);

    if (coach) {
      db.prepare("UPDATE users SET role = 'family' WHERE id = ? AND role = 'coach'").run(coach.user_id);
    }

    db.prepare('DELETE FROM coaches WHERE id = ?').run(id);
    res.json({ message: 'Coach deleted' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete coach' });
  }
});

router.post('/:id/teams', requirePermission('coaches', 'edit'), (req, res) => {
  try {
    const { id } = req.params;
    const { team_id } = req.body;

    if (req.session.userRole !== 'admin') {
      const coach = db.prepare('SELECT * FROM coaches WHERE id = ?').get(id);
      if (coach.user_id !== req.session.userId) {
        return res.status(403).json({ error: 'Not authorized' });
      }
    }

    db.prepare('INSERT OR IGNORE INTO team_coaches (coach_id, team_id) VALUES (?, ?)').run(id, team_id);
    res.json({ message: 'Coach assigned to team' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to assign coach to team' });
  }
});

router.delete('/:id/teams/:teamId', requirePermission('coaches', 'edit'), (req, res) => {
  try {
    const { id, teamId } = req.params;

    if (req.session.userRole !== 'admin') {
      const coach = db.prepare('SELECT * FROM coaches WHERE id = ?').get(id);
      if (coach.user_id !== req.session.userId) {
        return res.status(403).json({ error: 'Not authorized' });
      }
    }

    db.prepare('DELETE FROM team_coaches WHERE coach_id = ? AND team_id = ?').run(id, teamId);
    res.json({ message: 'Coach removed from team' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to remove coach from team' });
  }
});

module.exports = router;
