const App = {
  async init() {
    this.setupRoutes();
    window.addEventListener('beforeunload', () => { this.flushPendingDeletes(); });
    await Auth.init();
    Router.init();
  },

  setupRoutes() {
    // Wrap a page renderer so it records itself as the "underlying view" that
    // drawers sit on top of and that refreshView() re-renders in place.
    const view = (fn) => (params) => this.enterView(() => fn(params || {}));

    Router.route('/', view(() => this.renderLogin()));
    Router.route('/register', view(() => this.renderRegister()));
    Router.route('/pending', view(() => this.renderPending()));
    Router.route('/dashboard', view(() => this.renderDashboard()));
    Router.route('/my-schedule', view(() => this.renderMySchedule()));
    Router.route('/schedule', view(() => this.renderSchedule()));
    Router.route('/games', view(() => this.renderGames()));
    // Drawer deep links: open over the current page (or the dashboard if none)
    Router.route('/games/new', () => this.enterDrawerRoute(onClose =>
      this.showGameForm(null, Router.getParams().date, { onClose })));
    Router.route('/games/:id/edit', (params) => this.enterDrawerRoute(onClose =>
      this.showGameForm(params.id, null, { onClose })));
    Router.route('/teams', view(() => this.renderTeams()));
    Router.route('/teams/:id', view((params) => this.renderTeamDetail(params.id)));
    Router.route('/players', view(() => this.renderPlayers()));
    Router.route('/players/:id', view((params) => this.renderPlayerDetail(params.id)));
    Router.route('/opponents', view(() => this.renderOpponents()));
    Router.route('/opponents/:id', view((params) => this.renderOpponentDetail(params.id)));
    Router.route('/seasons', view(() => this.renderSeasons()));
    Router.route('/families', view(() => this.renderFamilies()));
    Router.route('/families/:id', view((params) => this.renderFamilyDetail(params.id)));
    Router.route('/coaches', view(() => this.renderCoaches()));
    Router.route('/coaches/:id', view((params) => this.renderCoachDetail(params.id)));
    Router.route('/settings', view(() => this.renderSettings()));
    Router.route('/events', view(() => this.renderEvents()));
    Router.route('/events/new', () => this.enterDrawerRoute(onClose =>
      this.showEventForm(null, Router.getParams().date, { onClose })));
    Router.route('/events/:id/edit', (params) => this.enterDrawerRoute(onClose =>
      this.showEventForm(params.id, null, { onClose })));
    Router.route('/users', view(() => this.renderUsers()));
  },

  // Page navigation: discard any open drawer and remember the page for refreshView().
  enterView(render) {
    Drawer.onClose = null; // navigating away: don't rewrite the URL back to the old page
    Drawer.close(true);
    this.baseHash = window.location.hash || '#/';
    this._baseView = render;
    return render();
  },

  async enterDrawerRoute(openDrawer) {
    if (!Auth.requireAuth()) return;
    if (!this._baseView) {
      // Deep link with nothing rendered yet: show the dashboard underneath.
      this.baseHash = '#/dashboard';
      this._baseView = () => this.renderDashboard();
      await this._baseView();
    }
    // replaceState does not fire hashchange, so closing leaves the page untouched.
    openDrawer(() => history.replaceState(null, '', this.baseHash));
  },

  // Re-render the underlying page after a save, keeping scroll, filters (in the
  // URL hash) and the calendar's month/view.
  async refreshView() {
    if (!this._baseView) return;
    const scrollY = window.scrollY;
    if (window.calendar && document.getElementById('calendarContainer')) {
      this._keepCalendar = { currentDate: new Date(window.calendar.currentDate), view: window.calendar.view };
    }
    await this._baseView();
    window.scrollTo(0, scrollY);
  },

  renderLogin() {
    if (Auth.currentUser) {
      Router.navigate('/dashboard');
      return;
    }

    const main = document.getElementById('main');
    main.innerHTML = `
      <div class="auth-container">
        <h1>Vikings Soccer Club</h1>
        <div class="card">
          <h2>Login</h2>
          <form id="loginForm">
            <div class="form-group">
              <label>Email</label>
              <input type="email" name="email" required>
            </div>
            <div class="form-group">
              <label>Password</label>
              <input type="password" name="password" required>
            </div>
            <button type="submit" class="btn btn-primary">Login</button>
            <p class="switch-auth">Don't have an account? <a onclick="Router.navigate('/register')">Register</a></p>
          </form>
        </div>
      </div>
    `;

    document.getElementById('loginForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const formData = new FormData(e.target);
      try {
        await Auth.login(formData.get('email'), formData.get('password'));
        this.showToast('Login successful', 'success');
        Router.navigate('/dashboard');
      } catch (err) {
        this.showToast(err.message, 'error');
      }
    });
  },

  renderRegister() {
    if (Auth.currentUser) {
      Router.navigate('/dashboard');
      return;
    }

    const main = document.getElementById('main');
    main.innerHTML = `
      <div class="auth-container">
        <h1>Vikings Soccer Club</h1>
        <div class="card">
          <h2>Register</h2>
          <form id="registerForm">
            <div class="form-group">
              <label>Email</label>
              <input type="email" name="email" required>
            </div>
            <div class="form-group">
              <label>Password</label>
              <input type="password" name="password" required>
            </div>
            <div class="form-group">
              <label>Name</label>
              <input type="text" name="name" required>
            </div>
            <div class="form-group">
              <label>Phone</label>
              <input type="tel" name="phone">
            </div>
            <button type="submit" class="btn btn-primary">Register</button>
            <p class="switch-auth">Already have an account? <a onclick="Router.navigate('/')">Login</a></p>
          </form>
        </div>
      </div>
    `;

    document.getElementById('registerForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const formData = new FormData(e.target);
      try {
        await Auth.register(
          formData.get('email'),
          formData.get('password'),
          formData.get('name'),
          formData.get('phone')
        );
        this.showToast('Registration successful — your account is pending approval', 'success');
        Router.navigate('/pending');
      } catch (err) {
        this.showToast(err.message, 'error');
      }
    });
  },

  renderPending() {
    const main = document.getElementById('main');
    main.innerHTML = `
      <div class="auth-container">
        <h1>Vikings Soccer Club</h1>
        <div class="card" style="text-align:center;">
          <h2>Account Pending Approval</h2>
          <p style="color:var(--text-dim); margin: 1rem 0;">
            Your account has been created and is waiting for an administrator to grant access.
            Please check back later or contact your club administrator.
          </p>
          <button class="btn btn-outline" onclick="Auth.logout()">Logout</button>
        </div>
      </div>
    `;
  },

  // Escapes user-provided text for safe interpolation into innerHTML (null/undefined -> '')
  escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  },

  // Local-time YYYY-MM-DD (game dates are stored in local time, never UTC)
  localDateString(date) {
    const pad = (n) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  },

  // Shared by dashboard tiles and /schedule?filter=... so counts always match the list
  applyQuickFilter(games, filter, homeLocation) {
    const today = this.localDateString(new Date());
    const weekEnd = new Date();
    weekEnd.setDate(weekEnd.getDate() + 6);
    const weekEndStr = this.localDateString(weekEnd);
    const byStart = (a, b) => a.game_date.localeCompare(b.game_date) || a.start_time.localeCompare(b.start_time);

    switch (filter) {
      case 'week':
        return games.filter(g => g.game_date >= today && g.game_date <= weekEndStr).sort(byStart);
      case 'upcoming':
        return games.filter(g => g.game_date >= today).sort(byStart);
      case 'conflicts':
        return games.filter(g => g.has_conflict);
      case 'home': {
        const home = (homeLocation || 'Evergreen').toLowerCase();
        return games.filter(g => g.location && g.location.toLowerCase() === home);
      }
      default:
        return games;
    }
  },

  formatCountdown(game, now) {
    const start = new Date(`${game.game_date}T${game.start_time}`);
    const mins = Math.round((start - now) / 60000);
    if (mins <= 0) return 'In progress';
    if (mins < 60) return `Starts in ${mins} min`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `Starts in ${hours}h ${mins % 60}m`;
    const days = Math.floor(hours / 24);
    return `Starts in ${days} day${days === 1 ? '' : 's'} ${hours % 24}h`;
  },

  async renderDashboard() {
    if (!Auth.requireAuth()) return;

    const main = document.getElementById('main');
    main.innerHTML = '<div class="loading">Loading...</div>';

    try {
      const [gamesData, teamsData, settingsData, eventsData] = await Promise.all([
        API.games.getAll(),
        Auth.can('teams', 'view') ? API.teams.getMy() : Promise.resolve({ teams: [] }),
        API.settings.get(),
        Auth.can('events', 'view') ? API.events.getAll() : Promise.resolve({ events: [] })
      ]);

      const e = this.escapeHtml;
      const games = gamesData.games;
      const homeLocation = settingsData.settings.home_location || 'Evergreen';
      const isAdmin = Auth.isAdmin();
      const isCoach = Auth.isCoach();
      const canCreate = Auth.can('games', 'create');
      const totalTeams = teamsData.teams?.length || 0;
      const hasGames = games.length > 0;

      // Upcoming = date >= today, sorted by date + start time (string compare is safe for YYYY-MM-DD / HH:MM)
      const upcoming = this.applyQuickFilter(games, 'upcoming', homeLocation);
      const conflictCount = this.applyQuickFilter(games, 'conflicts', homeLocation).length;
      const stats = [
        { label: 'This Week', filter: 'week', value: this.applyQuickFilter(games, 'week', homeLocation).length },
        { label: 'Upcoming', filter: 'upcoming', value: upcoming.length },
        { label: 'Total Games', filter: null, value: games.length }
      ];
      if (isAdmin) {
        stats.push({ label: 'Conflicts', filter: 'conflicts', value: conflictCount, warn: conflictCount > 0 });
      }
      if (isCoach) {
        stats.push({ label: 'Your Teams', href: '#/teams', value: totalTeams });
      }
      stats.push({ label: 'Home Games', filter: 'home', value: this.applyQuickFilter(games, 'home', homeLocation).length });

      const hour = new Date().getHours();
      const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
      const userName = Auth.currentUser?.name?.split(' ')[0] || 'there';

      // Next Up: first upcoming game for the user's teams that hasn't ended yet
      const myTeamIds = new Set((teamsData.teams || []).map(t => Number(t.id)));
      const pool = myTeamIds.size ? upcoming.filter(g => myTeamIds.has(Number(g.team_id))) : upcoming;
      const now = new Date();
      const nextGame = pool.find(g => new Date(`${g.game_date}T${g.end_time}`) > now);

      const locationLink = (g) => g.location
        ? `<a href="https://maps.google.com/?q=${encodeURIComponent(g.location)}" target="_blank" rel="noopener" class="link" onclick="event.stopPropagation()">${e(g.location)}</a>`
        : 'TBD';

      main.innerHTML = `
        <div class="header-actions">
          <h1>${e(greeting)}, ${e(userName)}</h1>
          <div class="quick-actions">
            ${canCreate ? `<button class="btn btn-primary" onclick="App.showGameForm()">Schedule New Game</button>` : ''}
            ${isCoach ? `<button class="btn btn-outline" onclick="Router.navigate('/my-schedule')">My Schedule</button>` : ''}
            <button class="btn btn-secondary" onclick="Router.navigate('/schedule')">View Schedule</button>
          </div>
        </div>

        ${hasGames ? (nextGame ? `
          <div class="card next-up clickable" role="button" tabindex="0"
               onclick="App.showGameDetailsModal(${Number(nextGame.id)})"
               onkeydown="if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); App.showGameDetailsModal(${Number(nextGame.id)}); }">
            <div class="next-up__label">Next Up</div>
            <div class="next-up__countdown">${e(this.formatCountdown(nextGame, now))}</div>
            <div class="next-up__teams">${e(nextGame.team_name)} vs ${e(nextGame.opponent_name)}</div>
            <div class="next-up__meta">${e(nextGame.game_date)} at ${e(nextGame.start_time)} &middot; ${locationLink(nextGame)}</div>
            <span class="next-up__cta">View details &rarr;</span>
          </div>
        ` : `
          <div class="card next-up">
            <div class="next-up__label">Next Up</div>
            <p class="empty-state">No upcoming games for your teams</p>
          </div>
        `) : ''}

        ${!hasGames && totalTeams === 0 ? `
          <div class="card welcome-card">
            <h2>Welcome to VSC Scheduler</h2>
            <p>Get started by creating your first game or team below.
            ${canCreate ? `
              <button class="btn btn-primary" onclick="App.showGameForm()">Schedule First Game</button>
              <button class="btn btn-secondary" onclick="Router.navigate('/schedule')">View All Games</button>
            ` : ''}
            ${Auth.can('teams', 'create') ? `
              <button class="btn btn-outline" style="margin-left:0.5rem" onclick="Router.navigate('/teams')">Manage Teams</button>
            ` : ''}
          </div>
        ` : `
        <div class="dashboard-layout">
          <div class="dashboard-left">
            <div id="calendarContainer"></div>
          </div>
          <div class="dashboard-right">
            <div class="dashboard-grid">
              ${stats.map(s => `
                <a class="stat-card" href="${s.href || `#/schedule${s.filter ? `?filter=${s.filter}` : ''}`}">
                  <h3>${e(s.label)}</h3>
                  <div class="value ${s.warn ? 'value-warning' : ''}">${s.value}</div>
                </a>
              `).join('')}
            </div>
          </div>
        </div>
        `}

        ${hasGames ? `
          <div class="card">
            <h2>Upcoming</h2>
            ${upcoming.slice(0, 5).map(game => `
              <div class="game-card clickable" role="button" tabindex="0"
                   onclick="App.showGameDetailsModal(${Number(game.id)})"
                   onkeydown="if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); App.showGameDetailsModal(${Number(game.id)}); }">
                <div class="game-date">${e(game.game_date)} at ${e(game.start_time)}</div>
                <div class="game-teams">${e(game.team_name)} vs ${e(game.opponent_name)}</div>
                <div class="game-location">${locationLink(game)}</div>
              </div>
            `).join('')}
            ${upcoming.length === 0 ? '<p class="empty-state">No upcoming games</p>' : ''}
            ${upcoming.length > 5 ? '<a href="#/schedule?filter=upcoming" class="link">See all upcoming games &rarr;</a>' : ''}
          </div>
        ` : ''}
      `;

      const calendarContainer = document.getElementById('calendarContainer');
      if (calendarContainer && window.Calendar) {
        // Keep the month/view the user was browsing across a refresh
        const keep = this._keepCalendar;
        this._keepCalendar = null;
        window.calendar = new Calendar(calendarContainer, {
          view: keep?.view,
          onDateClick: (date) => {
            if (Auth.can('games', 'create')) {
              this.showGameForm(null, date);
            } else {
              Router.navigate(`/schedule?date=${date}`);
            }
          },
          onGameClick: (gameId) => {
            if (Auth.can('games', 'edit')) {
              this.showGameForm(gameId);
            } else {
              this.showGameDetailsModal(gameId);
            }
          },
          onEventClick: (eventId) => {
            this.showEventDetailsModal(eventId);
          }
        });
        // Restore the month the user was browsing before a refresh
        if (keep) window.calendar.currentDate = keep.currentDate;
        window.calendar.setGames(gamesData.games);
        window.calendar.setEvents(eventsData.events);
      }
    } catch (err) {
      console.error('Dashboard error:', err);
      main.innerHTML = `<div class="alert alert-danger">${this.escapeHtml(err.message)}</div>`;
    }
  },

  async renderSchedule() {
    if (!Auth.requireAuth()) return;

    const main = document.getElementById('main');
    main.innerHTML = '<div class="loading">Loading...</div>';

    try {
      const [gamesData, seasonsData, teamsData, eventsData] = await Promise.all([
        API.games.getAll(),
        API.seasons.getAll(),
        API.teams.getAll(),
        Auth.can('events', 'view') ? API.events.getAll() : Promise.resolve({ events: [] })
      ]);

      const params = Router.getParams();
      let filteredGames = gamesData.games;

      if (params.season_id) {
        filteredGames = filteredGames.filter(g => g.season_id == params.season_id);
      }
      if (params.team_id) {
        filteredGames = filteredGames.filter(g => g.team_id == params.team_id);
      }

      const quickLabels = { week: 'This Week', upcoming: 'Upcoming', conflicts: 'Conflicts', home: 'Home Games' };
      const quick = quickLabels[params.filter] ? params.filter : null;
      let filteredEvents = eventsData.events;
      if (quick) {
        const settingsData = quick === 'home' ? await API.settings.get() : null;
        filteredGames = this.applyQuickFilter(filteredGames, quick, settingsData?.settings?.home_location);
        // Events have no conflicts or home/away, so only the date-based filters keep them
        const today = this.localDateString(new Date());
        const weekEnd = new Date();
        weekEnd.setDate(weekEnd.getDate() + 6);
        const weekEndStr = this.localDateString(weekEnd);
        filteredEvents = quick === 'upcoming' ? filteredEvents.filter(ev => ev.event_date >= today)
          : quick === 'week' ? filteredEvents.filter(ev => ev.event_date >= today && ev.event_date <= weekEndStr)
          : [];
      }

      main.innerHTML = `
        <h1>Schedule</h1>
        ${quick ? `
          <p class="active-filter">Showing: <strong>${quickLabels[quick]}</strong>
            <a href="#/schedule" class="link">Clear</a></p>
        ` : ''}
        <div class="filter-bar">
          <select id="seasonFilter" onchange="App.filterSchedule()">
            <option value="">All Seasons</option>
            ${seasonsData.seasons.map(s => `
              <option value="${Number(s.id)}" ${params.season_id == s.id ? 'selected' : ''}>${this.escapeHtml(s.name)}</option>
            `).join('')}
          </select>
          <select id="teamFilter" onchange="App.filterSchedule()">
            <option value="">All Teams</option>
            ${teamsData.teams.map(t => `
              <option value="${Number(t.id)}" ${params.team_id == t.id ? 'selected' : ''}>${this.escapeHtml(t.name)}</option>
            `).join('')}
          </select>
          <button class="btn btn-outline" onclick="window.print()">Print Schedule</button>
        </div>
        <div id="scheduleList">
          ${this.renderScheduleList(filteredGames, filteredEvents)}
        </div>
      `;
    } catch (err) {
      main.innerHTML = `<div class="alert alert-danger">${err.message}</div>`;
    }
  },

  renderGameList(games) {
    if (games.length === 0) {
      return '<p class="empty-state">No games scheduled</p>';
    }

    const grouped = {};
    games.forEach(game => {
      if (!grouped[game.game_date]) {
        grouped[game.game_date] = [];
      }
      grouped[game.game_date].push(game);
    });

    const e = this.escapeHtml;
    return Object.entries(grouped).sort((a, b) => a[0].localeCompare(b[0])).map(([date, dayGames]) => `
      <div class="card">
        <h3>${e(date)}</h3>
        ${dayGames.map(game => `
          <div class="game-card">
            <div class="game-date">${e(game.start_time)} - ${e(game.end_time)}</div>
            <div class="game-teams"><a href="#/teams/${Number(game.team_id)}" class="link">${e(game.team_name)}</a> vs <a href="#/opponents/${Number(game.opponent_id)}" class="link">${e(game.opponent_name)}</a></div>
            <div class="game-location">${game.location ? `<a href="https://maps.google.com/?q=${encodeURIComponent(game.location)}" target="_blank" rel="noopener" class="link">${e(game.location)}</a>` : 'TBD'}</div>
            ${game.notes ? `<div class="game-notes">${e(game.notes)}</div>` : ''}
            ${game.season_name ? `<div class="game-date">${e(game.season_name)}</div>` : ''}
          </div>
        `).join('')}
      </div>
    `).join('');
  },

  renderScheduleList(games, events) {
    const e = this.escapeHtml;
    // Collect all date keys
    const dates = new Set();
    games.forEach(g => dates.add(g.game_date));
    events.forEach(event => dates.add(event.event_date));

    if (dates.size === 0) {
      return '<p class="empty-state">No games or events scheduled</p>';
    }

    return Array.from(dates)
      .sort()
      .map(date => {
        const dayGames = games.filter(game => game.game_date === date);
        const dayEvents = events.filter(event => event.event_date === date);

        if (dayGames.length === 0 && dayEvents.length === 0) return '';

        let html = `<div class="card"><h3>${e(date)}</h3>`;

        // Games
        if (dayGames.length > 0) {
          html += dayGames.map(game => {
            const locationLink = game.location
              ? `<a href="https://maps.google.com/?q=${encodeURIComponent(game.location)}" target="_blank" rel="noopener" class="link">${e(game.location)}</a>`
              : 'TBD';
            return `
            <div class="game-card">
              <div class="game-date">${e(game.start_time)} - ${e(game.end_time)}</div>
              <div class="game-teams"><a href="#/teams/${Number(game.team_id)}" class="link">${e(game.team_name)}</a> vs <a href="#/opponents/${Number(game.opponent_id)}" class="link">${e(game.opponent_name)}</a></div>
              <div class="game-location">${locationLink}</div>
              ${game.notes ? `<div class="game-notes">${e(game.notes)}</div>` : ''}
              ${game.season_name ? `<div class="game-date">${e(game.season_name)}</div>` : ''}
            </div>
          `;
          }).join('');
        }

        // Events
        if (dayEvents.length > 0) {
          html += dayEvents.map(event => {
            const eventType = ['tournament', 'party', 'meeting', 'practice', 'other'].includes(event.event_type)
              ? event.event_type
              : 'other';
            return `
            <div class="game-card" style="border-left-color: ${this._eventColor(event.event_type)};">
              <div class="game-date">${e(event.start_time || 'All Day')} — ${e(event.end_time || '—')}</div>
              <div class="game-teams">${e(event.name)}</div>
              <div class="game-location" style="color: var(--text-dim);">${e(event.location || 'TBD')} — <span class="event-type-badge event-type-${eventType}">${e(eventType)}</span></div>
              ${event.description ? `<div class="game-notes">${e(event.description)}</div>` : ''}
            </div>
          `;
          }).join('');
        }

        html += '</div>';
        return html;
      }).join('');
  },

  _eventColor(type) {
    const known = ['tournament', 'party', 'meeting', 'practice', 'other'];
    return `var(--event-${known.includes(type) ? type : 'other'})`;
  },

  filterSchedule() {
    const season_id = document.getElementById('seasonFilter').value;
    const team_id = document.getElementById('teamFilter').value;
    const params = new URLSearchParams();
    if (season_id) params.set('season_id', season_id);
    if (team_id) params.set('team_id', team_id);
    // Preserve the dashboard quick filter (week/upcoming/conflicts/home) across dropdown changes
    const quick = Router.getParams().filter;
    if (quick) params.set('filter', quick);
    const query = params.toString();
    Router.navigate(`/schedule${query ? '?' + query : ''}`);
  },

  async renderGames() {
    if (!Auth.requireAuth()) return;

    const main = document.getElementById('main');
    main.innerHTML = '<div class="loading">Loading...</div>';

    try {
      const [gamesData, teamsData, opponentsData, seasonsData] = await Promise.all([
        API.games.getAll(),
        API.teams.getMy(),
        API.opponents.getAll(),
        API.seasons.getAll()
      ]);

      const settings = await API.settings.get();

      main.innerHTML = `
        <div class="header-actions">
          <h1>Games</h1>
          ${Auth.can('games', 'create') ? `<button class="btn btn-primary" onclick="App.showGameForm()">+ New Game</button>` : ''}
        </div>
        <div class="card">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Time</th>
                <th>Team</th>
                <th>Opponent</th>
                <th>Location</th>
                <th>Season</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${gamesData.games.map(game => `
                <tr>
                  <td>${game.game_date}</td>
                  <td>${game.start_time} - ${game.end_time}</td>
                  <td><a href="#/teams/${game.team_id}" class="link">${game.team_name}</a></td>
                  <td><a href="#/opponents/${game.opponent_id}" class="link">${game.opponent_name}</a></td>
                  <td>${game.location ? `<a href="https://maps.google.com/?q=${encodeURIComponent(game.location)}" target="_blank" class="link">${game.location}</a>` : 'TBD'}</td>
                  <td>${game.season_name || 'N/A'}</td>
                  <td class="actions">
                    ${Auth.can('games', 'edit') ? `<button class="btn btn-outline" onclick="App.showGameForm(${game.id})">Edit</button>` : ''}
                    ${Auth.can('games', 'delete') ? `<button class="btn btn-danger" onclick="App.deleteGame(${game.id}, this)">Delete</button>` : ''}
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
          ${gamesData.games.length === 0 ? '<p class="empty-state">No games scheduled</p>' : ''}
        </div>
      `;
    } catch (err) {
      main.innerHTML = `<div class="alert alert-danger">${err.message}</div>`;
    }
  },

  async showGameForm(editId = null, prefillDate = null, { onClose = null, prefill = null } = {}) {
    if (!Auth.requireAuth()) return;
    if (!Auth.can('games', editId ? 'edit' : 'create')) {
      this.showToast('You do not have permission to ' + (editId ? 'edit' : 'create') + ' games', 'error');
      return;
    }

    try {
      const [teamsData, opponentsData, seasonsData, settingsData] = await Promise.all([
        API.teams.getMy(),
        API.opponents.getAll(),
        API.seasons.getAll(),
        API.settings.get()
      ]);

      let game = null;
      if (editId) {
        const gamesData = await API.games.getAll();
        game = gamesData.games.find(g => g.id == editId);
        if (!game) {
          this.showToast('Game not found', 'error');
          return;
        }
      }

      const defaultDuration = parseInt(settingsData.settings.default_game_duration) || 90;
      window._defaultGameDuration = defaultDuration;
      window._homeLocation = settingsData.settings.home_location || 'Evergreen';
      const gameDate = game?.game_date || prefill?.game_date || prefillDate || '';
      // Defaults for new games: pre-pick a select when there is only one choice
      const soleTeamId = !game && teamsData.teams.length === 1 ? teamsData.teams[0].id : null;
      const soleSeasonId = !game && seasonsData.seasons.length === 1 ? seasonsData.seasons[0].id : null;

      closeModal(); // dismiss the game-details modal if the drawer was opened from it
      Drawer.open(editId ? 'Edit Game' : 'New Game', `
        <form id="gameForm">
          <input type="hidden" name="id" value="${escapeHtml(editId)}">
          <div class="form-group">
            <label>Team *</label>
            <select name="team_id" required>
              <option value="">Select Team</option>
              ${teamsData.teams.map(t => `
                <option value="${t.id}" ${game?.team_id == t.id || soleTeamId === t.id ? 'selected' : ''}>${escapeHtml(t.name)}</option>
              `).join('')}
            </select>
          </div>
          <div class="form-group">
            <label>Opponent *</label>
            <select name="opponent_id" id="opponentSelect" required onchange="App.updateGameLocations()">
              <option value="">Select Opponent</option>
              ${opponentsData.opponents.map(o => `
                <option value="${o.id}" data-location="${escapeHtml(o.location)}" ${game?.opponent_id == o.id ? 'selected' : ''}>${escapeHtml(o.name)}</option>
              `).join('')}
            </select>
          </div>
          <div class="form-group">
            <label>Season</label>
            <select name="season_id">
              <option value="">Select Season</option>
              ${seasonsData.seasons.map(s => `
                <option value="${s.id}" ${game?.season_id == s.id || soleSeasonId === s.id ? 'selected' : ''}>${escapeHtml(s.name)}</option>
              `).join('')}
            </select>
          </div>
          <div class="form-group">
            <label>Location *</label>
            <select name="location" id="locationSelect" required>
              <option value="">Select an opponent first</option>
            </select>
          </div>
          <div class="form-group">
            <label>Date *</label>
            <input type="date" name="game_date" value="${escapeHtml(gameDate)}" required>
          </div>
          <div class="form-group">
            <label>Start Time *</label>
            <input type="time" name="start_time" value="${escapeHtml(game?.start_time || prefill?.start_time)}" required>
          </div>
          <div class="form-group">
            <label>End Time *</label>
            <input type="time" name="end_time" value="${escapeHtml(game?.end_time || prefill?.end_time)}" required>
          </div>
          <div class="form-group">
            <label>Notes</label>
            <textarea name="notes">${escapeHtml(game?.notes)}</textarea>
          </div>
          <div id="conflictWarning" class="alert alert-warning hidden"></div>
          <div class="drawer-actions">
            <button type="submit" class="btn btn-primary">${editId ? 'Update' : 'Create'} Game</button>
            <button type="button" class="btn btn-outline" onclick="Drawer.close()">Cancel</button>
          </div>
        </form>
      `, { onClose });

      const form = document.getElementById('gameForm');
      // End time follows start time (default game duration from settings)
      form.querySelector('[name="start_time"]').addEventListener('change', () => App.calculateEndTime());

      // If editing, pre-populate the location dropdown for the saved opponent
      if (game) App.updateGameLocations(game.location);
      Drawer.snapshot(); // programmatic setup above is not an unsaved change

      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const formData = new FormData(e.target);
        const data = {
          team_id: parseInt(formData.get('team_id')),
          opponent_id: parseInt(formData.get('opponent_id')),
          season_id: formData.get('season_id') ? parseInt(formData.get('season_id')) : null,
          location: formData.get('location'),
          game_date: formData.get('game_date'),
          start_time: formData.get('start_time'),
          end_time: formData.get('end_time'),
          notes: formData.get('notes')
        };

        try {
          if (editId) {
            await API.games.update(editId, data);
            this.showToast('Game updated', 'success');
          } else {
            await API.games.create(data);
            this.showToast('Game created', 'success');
          }
          Drawer.close(true);
          this.refreshView();
        } catch (err) {
          this.showToast(err.message, 'error');
        }
      });

      form.addEventListener('change', async () => {
        const team_id = form.querySelector('[name="team_id"]').value;
        const game_date = form.querySelector('[name="game_date"]').value;
        const start_time = form.querySelector('[name="start_time"]').value;
        const end_time = form.querySelector('[name="end_time"]').value;
        const location = form.querySelector('[name="location"]').value;

        if (team_id && game_date && start_time && end_time) {
          try {
            const result = await API.games.checkConflicts({
              team_id,
              game_date,
              start_time,
              end_time,
              location,
              exclude_game_id: editId || undefined
            });

            const warningEl = document.getElementById('conflictWarning');
            if (!warningEl) return; // drawer closed while the request was in flight
            if (result.conflicts && result.conflicts.length > 0) {
              warningEl.classList.remove('hidden');
              warningEl.innerHTML = `
                <strong>Conflicts detected:</strong><br>
                ${result.conflicts.map(c => `
                  ${escapeHtml(c.type)} conflict: ${escapeHtml(c.game.team_name)} vs ${escapeHtml(c.game.opponent_name)} at ${escapeHtml(c.game.start_time)}-${escapeHtml(c.game.end_time)} (${escapeHtml(c.game.location || 'TBD')})
                `).join('<br>')}
              `;
            } else {
              warningEl.classList.add('hidden');
            }
          } catch (err) {
            console.error('Conflict check failed:', err);
          }
        }
      });
    } catch (err) {
      this.showToast(err.message, 'error');
    }
  },

  // Rebuild the location dropdown based on the currently selected opponent.
  // Pass currentLocation to pre-select a value (used when editing an existing game).
  updateGameLocations(currentLocation = null) {
    const opponentSelect = document.getElementById('opponentSelect');
    const locationSelect = document.getElementById('locationSelect');
    if (!opponentSelect || !locationSelect) return;

    const selectedOption = opponentSelect.options[opponentSelect.selectedIndex];
    const opponentLocation = selectedOption?.dataset?.location || '';
    const opponentName = selectedOption?.text || 'Opponent';
    const homeLocation = window._homeLocation || 'Evergreen';

    // Build the two location options: VSC home field and the opponent's field
    let options = `<option value="">Select Location</option>`;
    options += `<option value="${escapeHtml(homeLocation)}" ${currentLocation === homeLocation ? 'selected' : ''}>${escapeHtml(homeLocation)} (VSC Home)</option>`;

    if (opponentLocation) {
      options += `<option value="${escapeHtml(opponentLocation)}" ${currentLocation === opponentLocation ? 'selected' : ''}>${escapeHtml(opponentLocation)} (${escapeHtml(opponentName)})</option>`;
    } else {
      options += `<option value="" disabled>Opponent has no location on file</option>`;
    }

    locationSelect.innerHTML = options;
  },

  calculateEndTime() {
    const startInput = document.querySelector('[name="start_time"]');
    const endInput = document.querySelector('[name="end_time"]');
    if (startInput.value) {
      const [hours, minutes] = startInput.value.split(':').map(Number);
      const duration = window._defaultGameDuration || 90;
      const totalStartMinutes = hours * 60 + minutes;
      const totalEndMinutes = totalStartMinutes + duration;
      const endHours = Math.floor(totalEndMinutes / 60) % 24;
      const endMinutes = totalEndMinutes % 60;
      endInput.value = `${String(endHours).padStart(2, '0')}:${String(endMinutes).padStart(2, '0')}`;
    }
  },

  deleteGame(id, btn) {
    this.softDelete({ btn, noun: 'Game', request: () => API.games.delete(id) });
  },

  async renderTeams() {
    if (!Auth.requireAuth()) return;

    const main = document.getElementById('main');
    main.innerHTML = '<div class="loading">Loading...</div>';

    try {
      const data = await API.teams.getAll();

      main.innerHTML = `
        <div class="header-actions">
          <h1>Teams</h1>
          ${Auth.can('teams', 'create') ? `<button class="btn btn-primary" onclick="App.showTeamForm()">+ New Team</button>` : ''}
        </div>
        <div class="card">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Age Group</th>
                <th>Coaches</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${data.teams.map(team => `
                <tr>
                  <td><a href="#/teams/${team.id}" class="link">${team.name}</a></td>
                  <td>${team.age_group || 'N/A'}</td>
                  <td>${team.coaches ? team.coaches.split(',').map(c => {
        const [cid, cname] = c.split(':');
        return `<a href="#/coaches/${cid}" class="link">${cname}</a>`;
      }).join(', ') : 'None'}</td>
                  <td class="actions">
                    <button class="btn btn-outline" onclick="Router.navigate('/teams/${team.id}')">View</button>
                    ${Auth.can('teams', 'edit') ? `<button class="btn btn-outline" onclick="App.showTeamForm(${team.id})">Edit</button>` : ''}
                    ${Auth.can('teams', 'delete') ? `<button class="btn btn-danger" onclick="App.deleteTeam(${team.id}, this)">Delete</button>` : ''}
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
          ${data.teams.length === 0 ? '<p class="empty-state">No teams created</p>' : ''}
        </div>
      `;
    } catch (err) {
      main.innerHTML = `<div class="alert alert-danger">${err.message}</div>`;
    }
  },

  async renderTeamDetail(id) {
    if (!Auth.requireAuth()) return;

    const main = document.getElementById('main');
    main.innerHTML = '<div class="loading">Loading...</div>';

    try {
      const [teamData, playersData] = await Promise.all([
        API.teams.getAll(),
        API.teams.getPlayers(id)
      ]);

      const team = teamData.teams.find(t => t.id == id);

      main.innerHTML = `
        <div class="header-actions">
          <h1>${team?.name || 'Team'}</h1>
          <div>
            ${Auth.can('teams', 'edit') ? `<button class="btn btn-outline" onclick="App.showTeamForm(${id})">Edit</button>` : ''}
            <button class="btn btn-outline" onclick="Router.navigate('/teams')">Back to Teams</button>
          </div>
        </div>
        <div class="card">
          <h2>Team Info</h2>
          <p><strong>Age Group:</strong> ${team?.age_group || 'N/A'}</p>
          <p><strong>Coaches:</strong> ${team?.coaches || 'None'}</p>
        </div>
        <div class="card">
          <h2>Players</h2>
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Birth Date</th>
                <th>Family</th>
              </tr>
            </thead>
            <tbody>
              ${playersData.players.map(p => `
                <tr>
                  <td><a href="#/players/${p.id}" class="link">${p.name}</a></td>
                  <td>${p.birth_date || 'N/A'}</td>
                  <td>${Auth.can('families', 'view')
          ? `<a href="#/families/${p.family_id}" class="link">${p.family_name || 'N/A'}</a>`
          : (p.family_name || 'N/A')
        }</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
          ${playersData.players.length === 0 ? '<p class="empty-state">No players on this team</p>' : ''}
        </div>
      `;
    } catch (err) {
      main.innerHTML = `<div class="alert alert-danger">${err.message}</div>`;
    }
  },

  async showTeamForm(editId = null) {
    let team = null;
    let currentCoaches = [];
    if (editId) {
      const data = await API.teams.getAll();
      team = data.teams.find(t => t.id == editId);
      if (team && team.coaches) {
        currentCoaches = team.coaches.split(',').map(c => c.split(':')[0]);
      }
    }

    const coachesData = await API.coaches.getAll();
    const coaches = coachesData.coaches || [];

    Drawer.open(editId ? 'Edit Team' : 'New Team', `
      <form id="teamForm">
        <input type="hidden" name="id" value="${editId || ''}">
        <div class="form-group">
          <label>Name *</label>
          <input type="text" name="name" value="${escapeHtml(team?.name)}" required>
        </div>
        <div class="form-group">
          <label>Age Group</label>
          <input type="text" name="age_group" value="${escapeHtml(team?.age_group)}">
        </div>
        <div class="form-group">
          <label>Coaches</label>
          <select name="coaches" multiple style="height: 120px;">
            ${coaches.map(c => `
              <option value="${c.id}" ${currentCoaches.includes(String(c.id)) ? 'selected' : ''}>${escapeHtml(c.name)}</option>
            `).join('')}
          </select>
          <small style="color: var(--text-dim);">Hold Ctrl/Cmd to select multiple</small>
        </div>
        <div class="drawer-actions">
          <button type="submit" class="btn btn-primary">${editId ? 'Update' : 'Create'}</button>
          <button type="button" class="btn btn-outline" onclick="Drawer.close()">Cancel</button>
        </div>
      </form>
    `);

    document.getElementById('teamForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const formData = new FormData(e.target);
      const data = {
        name: formData.get('name'),
        age_group: formData.get('age_group')
      };
      const selectedCoaches = formData.getAll('coaches').map(Number);

      try {
        if (editId) {
          await API.teams.update(editId, data);

          const currentCoachIds = currentCoaches.map(Number);
          const toAdd = selectedCoaches.filter(id => !currentCoachIds.includes(id));
          const toRemove = currentCoachIds.filter(id => !selectedCoaches.includes(id));

          for (const coachId of toAdd) {
            await API.request(`/api/coaches/${coachId}/teams`, {
              method: 'POST',
              body: JSON.stringify({ team_id: parseInt(editId) })
            });
          }
          for (const coachId of toRemove) {
            await API.request(`/api/coaches/${coachId}/teams/${editId}`, {
              method: 'DELETE'
            });
          }

          this.showToast('Team updated', 'success');
        } else {
          await API.teams.create(data);
          this.showToast('Team created', 'success');
        }
        Drawer.close(true);
        this.refreshView();
      } catch (err) {
        this.showToast(err.message, 'error');
      }
    });
  },

  deleteTeam(id, btn) {
    this.softDelete({ btn, noun: 'Team', request: () => API.teams.delete(id) });
  },

  async renderPlayers() {
    if (!Auth.requireAuth()) return;

    const main = document.getElementById('main');
    main.innerHTML = '<div class="loading">Loading...</div>';

    try {
      const data = await API.players.getAll();

      main.innerHTML = `
        <div class="header-actions">
          <h1>Players</h1>
          ${Auth.can('players', 'create') ? `<button class="btn btn-primary" onclick="App.showPlayerForm()">+ New Player</button>` : ''}
        </div>
        <div class="card">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Birth Date</th>
                <th>Family</th>
                <th>Teams</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${data.players.map(p => `
                <tr>
                  <td><a href="#/players/${p.id}" class="link">${p.name}</a></td>
                  <td>${p.birth_date || 'N/A'}</td>
                  <td>${p.family_id && Auth.can('families', 'view') ? `<a href="#/families/${p.family_id}" class="link">${p.family_name}</a>` : (p.family_name || 'N/A')}</td>
                  <td>${p.teams ? p.teams.split(',').map(t => {
        const [tid, tname] = t.split(':');
        return `<a href="#/teams/${tid}" class="link">${tname}</a>`;
      }).join(', ') : 'None'}</td>
                  <td class="actions">
                    ${Auth.can('players', 'edit') ? `<button class="btn btn-outline" onclick="App.showPlayerForm(${p.id})">Edit</button>` : ''}
                    ${Auth.can('players', 'delete') ? `<button class="btn btn-danger" onclick="App.deletePlayer(${p.id}, this)">Delete</button>` : ''}
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
    } catch (err) {
      main.innerHTML = `<div class="alert alert-danger">${err.message}</div>`;
    }
  },

  async renderPlayerDetail(id) {
    if (!Auth.requireAuth()) return;

    const main = document.getElementById('main');
    main.innerHTML = '<div class="loading">Loading...</div>';

    try {
      const { player } = await API.players.getOne(id);

      const teamLinks = player.teams
        ? player.teams.split(',').map(t => {
          const [tid, tname] = t.split(':');
          return `<a href="#/teams/${tid}" class="link">${tname}</a>`;
        }).join(', ')
        : 'None';

      main.innerHTML = `
        <div class="header-actions">
          <h1>${player.name}</h1>
          <div>
            ${Auth.can('players', 'edit') ? `<button class="btn btn-outline" onclick="App.showPlayerForm(${player.id})">Edit</button>` : ''}
            <button class="btn btn-outline" onclick="Router.navigate('/players')">Back to Players</button>
          </div>
        </div>
        <div class="card">
          <h2>Player Info</h2>
          <p><strong>Birth Date:</strong> ${player.birth_date || 'N/A'}</p>
          <p><strong>Family:</strong> <a href="#/families/${player.family_id}" class="link">${player.family_name}</a></p>
          <p><strong>Teams:</strong> ${teamLinks}</p>
        </div>
      `;
    } catch (err) {
      main.innerHTML = `<div class="alert alert-danger">${err.message}</div>`;
    }
  },

  async renderFamilyDetail(id) {
    if (!Auth.requireAuth()) return;

    const main = document.getElementById('main');
    main.innerHTML = '<div class="loading">Loading...</div>';

    try {
      const { family, players } = await API.families.getOne(id);

      main.innerHTML = `
        <div class="header-actions">
          <h1>${family.name}</h1>
          <button class="btn btn-outline" onclick="Router.navigate('/families')">Back to Families</button>
        </div>
        <div class="card">
          <h2>Contact Info</h2>
          <p><strong>Account Name:</strong> ${family.user_name || 'N/A'}</p>
          <p><strong>Email:</strong> ${family.email || 'N/A'}</p>
        </div>
        <div class="card">
          <h2>Players</h2>
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Birth Date</th>
                <th>Teams</th>
              </tr>
            </thead>
            <tbody>
              ${players.map(p => {
        const teamLinks = p.teams
          ? p.teams.split(',').map(t => {
            const [tid, tname] = t.split(':');
            return `<a href="#/teams/${tid}" class="link">${tname}</a>`;
          }).join(', ')
          : 'None';
        return `
                  <tr>
                    <td><a href="#/players/${p.id}" class="link">${p.name}</a></td>
                    <td>${p.birth_date || 'N/A'}</td>
                    <td>${teamLinks}</td>
                  </tr>
                `;
      }).join('')}
            </tbody>
          </table>
          ${players.length === 0 ? '<p class="empty-state">No players in this family</p>' : ''}
        </div>
      `;
    } catch (err) {
      main.innerHTML = `<div class="alert alert-danger">${err.message}</div>`;
    }
  },

  async showPlayerForm(editId = null) {
    let player = null;
    const [playersData, familiesData, teamsData] = await Promise.all([
      API.players.getAll(),
      API.families.getAll(),
      API.teams.getAll()
    ]);

    if (editId) {
      player = playersData.players.find(p => p.id == editId);
    }

    Drawer.open(editId ? 'Edit Player' : 'New Player', `
      <form id="playerForm">
        <input type="hidden" name="id" value="${editId || ''}">
        <div class="form-group">
          <label>Name *</label>
          <input type="text" name="name" value="${escapeHtml(player?.name)}" required>
        </div>
        <div class="form-group">
          <label>Birth Date</label>
          <input type="date" name="birth_date" value="${escapeHtml(player?.birth_date)}">
        </div>
        <div class="form-group">
          <label>Family *</label>
          <select name="family_id" required>
            <option value="">Select Family</option>
            ${familiesData.families.map(f => `
              <option value="${f.id}" ${player?.family_id == f.id ? 'selected' : ''}>${escapeHtml(f.name)}</option>
            `).join('')}
          </select>
        </div>
        <div class="drawer-actions">
          <button type="submit" class="btn btn-primary">${editId ? 'Update' : 'Create'}</button>
          <button type="button" class="btn btn-outline" onclick="Drawer.close()">Cancel</button>
        </div>
      </form>
    `);

    document.getElementById('playerForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const formData = new FormData(e.target);
      const data = {
        name: formData.get('name'),
        birth_date: formData.get('birth_date'),
        family_id: parseInt(formData.get('family_id'))
      };

      try {
        if (editId) {
          await API.players.update(editId, data);
          this.showToast('Player updated', 'success');
        } else {
          await API.players.create(data);
          this.showToast('Player created', 'success');
        }
        Drawer.close(true);
        this.refreshView();
      } catch (err) {
        this.showToast(err.message, 'error');
      }
    });
  },

  deletePlayer(id, btn) {
    this.softDelete({ btn, noun: 'Player', request: () => API.players.delete(id) });
  },

  async renderOpponents() {
    if (!Auth.requireAuth()) return;

    const main = document.getElementById('main');
    main.innerHTML = '<div class="loading">Loading...</div>';

    try {
      const data = await API.opponents.getAll();

      main.innerHTML = `
        <div class="header-actions">
          <h1>Opponents</h1>
          <button class="btn btn-primary" onclick="App.showOpponentForm()">+ New Opponent</button>
        </div>
        <div class="card">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Contact</th>
                <th>Phone</th>
                <th>Email</th>
                <th>Location</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${data.opponents.map(o => `
                <tr>
                  <td><a href="#/opponents/${o.id}" class="link">${o.name}</a></td>
                  <td>${o.contact_name || 'N/A'}</td>
                  <td>${o.phone || 'N/A'}</td>
                  <td>${o.email ? `<a href="mailto:${o.email}" class="link">${o.email}</a>` : 'N/A'}</td>
                  <td>${o.location ? `<a href="https://maps.google.com/?q=${encodeURIComponent(o.location)}" target="_blank" class="link">${o.location}</a>` : 'N/A'}</td>
                  <td class="actions">
                    <button class="btn btn-outline" onclick="App.showOpponentForm(${o.id})">Edit</button>
                    ${Auth.isAdmin() ? `
                      <button class="btn btn-danger" onclick="App.deleteOpponent(${o.id}, this)">Delete</button>
                    ` : ''}
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
    } catch (err) {
      main.innerHTML = `<div class="alert alert-danger">${err.message}</div>`;
    }
  },

  async showOpponentForm(editId = null) {
    let opponent = null;
    if (editId) {
      const data = await API.opponents.getAll();
      opponent = data.opponents.find(o => o.id == editId);
    }

    Drawer.open(editId ? 'Edit Opponent' : 'New Opponent', `
      <form id="opponentForm">
        <input type="hidden" name="id" value="${editId || ''}">
        <div class="form-group">
          <label>Name *</label>
          <input type="text" name="name" value="${escapeHtml(opponent?.name)}" required>
        </div>
        <div class="form-group">
          <label>Contact Name</label>
          <input type="text" name="contact_name" value="${escapeHtml(opponent?.contact_name)}">
        </div>
        <div class="form-group">
          <label>Phone</label>
          <input type="tel" name="phone" value="${escapeHtml(opponent?.phone)}">
        </div>
        <div class="form-group">
          <label>Email</label>
          <input type="email" name="email" value="${escapeHtml(opponent?.email)}">
        </div>
        <div class="form-group">
          <label>Location</label>
          <input type="text" name="location" value="${escapeHtml(opponent?.location)}">
        </div>
        <div class="drawer-actions">
          <button type="submit" class="btn btn-primary">${editId ? 'Update' : 'Create'}</button>
          <button type="button" class="btn btn-outline" onclick="Drawer.close()">Cancel</button>
        </div>
      </form>
    `);

    document.getElementById('opponentForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const formData = new FormData(e.target);
      const data = {
        name: formData.get('name'),
        contact_name: formData.get('contact_name'),
        phone: formData.get('phone'),
        email: formData.get('email'),
        location: formData.get('location')
      };

      try {
        if (editId) {
          await API.opponents.update(editId, data);
          this.showToast('Opponent updated', 'success');
        } else {
          await API.opponents.create(data);
          this.showToast('Opponent created', 'success');
        }
        Drawer.close(true);
        this.refreshView();
      } catch (err) {
        this.showToast(err.message, 'error');
      }
    });
  },

  deleteOpponent(id, btn) {
    this.softDelete({ btn, noun: 'Opponent', request: () => API.opponents.delete(id) });
  },

  async renderOpponentDetail(id) {
    if (!Auth.requireAuth()) return;

    const main = document.getElementById('main');
    main.innerHTML = '<div class="loading">Loading...</div>';

    try {
      const data = await API.request(`/api/opponents/${id}`);
      const { opponent, games } = data;

      main.innerHTML = `
        <div class="header-actions">
          <h1>${opponent.name}</h1>
          <div>
            ${Auth.can('opponents', 'edit') ? `<button class="btn btn-outline" onclick="App.showOpponentForm(${opponent.id})">Edit</button>` : ''}
            <button class="btn btn-outline" onclick="Router.navigate('/opponents')">Back to Opponents</button>
          </div>
        </div>
        <div class="card">
          <h2>Contact Info</h2>
          <p><strong>Contact Name:</strong> ${opponent.contact_name || 'N/A'}</p>
          <p><strong>Phone:</strong> ${opponent.phone || 'N/A'}</p>
          <p><strong>Email:</strong> ${opponent.email ? `<a href="mailto:${opponent.email}" class="link">${opponent.email}</a>` : 'N/A'}</p>
          <p><strong>Location:</strong> ${opponent.location ? `<a href="https://maps.google.com/?q=${encodeURIComponent(opponent.location)}" target="_blank" class="link">${opponent.location}</a>` : 'N/A'}</p>
        </div>
        <div class="card">
          <h2>Scheduled Games</h2>
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Time</th>
                <th>Our Team</th>
                <th>Season</th>
              </tr>
            </thead>
            <tbody>
              ${games.map(g => `
                <tr>
                  <td>${g.game_date}</td>
                  <td>${g.start_time} - ${g.end_time}</td>
                  <td><a href="#/teams/${g.team_id}" class="link">${g.team_name}</a></td>
                  <td>${g.season_name || 'N/A'}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
          ${games.length === 0 ? '<p class="empty-state">No games scheduled against this opponent</p>' : ''}
        </div>
      `;
    } catch (err) {
      main.innerHTML = `<div class="alert alert-danger">${err.message}</div>`;
    }
  },

  async renderSeasons() {
    if (!Auth.requireAuth()) return;

    const main = document.getElementById('main');
    main.innerHTML = '<div class="loading">Loading...</div>';

    try {
      const data = await API.seasons.getAll();

      main.innerHTML = `
        <div class="header-actions">
          <h1>Seasons</h1>
          ${Auth.can('seasons', 'create') ? `<button class="btn btn-primary" onclick="App.showSeasonForm()">+ New Season</button>` : ''}
        </div>
        <div class="card">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Year</th>
                <th>Type</th>
                <th>Start Date</th>
                <th>End Date</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${data.seasons.map(s => `
                <tr>
                  <td>${s.name}</td>
                  <td>${s.year}</td>
                  <td>${s.type}</td>
                  <td>${s.start_date || 'N/A'}</td>
                  <td>${s.end_date || 'N/A'}</td>
                  <td class="actions">
                    ${Auth.can('seasons', 'edit') ? `<button class="btn btn-outline" onclick="App.showSeasonForm(${s.id})">Edit</button>` : ''}
                    ${Auth.can('seasons', 'delete') ? `<button class="btn btn-danger" onclick="App.deleteSeason(${s.id}, this)">Delete</button>` : ''}
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
    } catch (err) {
      main.innerHTML = `<div class="alert alert-danger">${err.message}</div>`;
    }
  },

  async showSeasonForm(editId = null) {
    let season = null;
    if (editId) {
      const data = await API.seasons.getAll();
      season = data.seasons.find(s => s.id == editId);
    }

    Drawer.open(editId ? 'Edit Season' : 'New Season', `
      <form id="seasonForm">
        <input type="hidden" name="id" value="${editId || ''}">
        <div class="form-group">
          <label>Name *</label>
          <input type="text" name="name" value="${escapeHtml(season?.name)}" required placeholder="e.g., Fall '25">
        </div>
        <div class="form-group">
          <label>Year *</label>
          <input type="text" name="year" value="${escapeHtml(season?.year)}" required placeholder="e.g., 2025">
        </div>
        <div class="form-group">
          <label>Type *</label>
          <select name="type" required>
            <option value="fall" ${season?.type === 'fall' ? 'selected' : ''}>Fall</option>
            <option value="winter" ${season?.type === 'winter' ? 'selected' : ''}>Winter</option>
            <option value="spring" ${season?.type === 'spring' ? 'selected' : ''}>Spring</option>
            <option value="summer" ${season?.type === 'summer' ? 'selected' : ''}>Summer</option>
          </select>
        </div>
        <div class="form-group">
          <label>Start Date</label>
          <input type="date" name="start_date" value="${escapeHtml(season?.start_date)}">
        </div>
        <div class="form-group">
          <label>End Date</label>
          <input type="date" name="end_date" value="${escapeHtml(season?.end_date)}">
        </div>
        <div class="drawer-actions">
          <button type="submit" class="btn btn-primary">${editId ? 'Update' : 'Create'}</button>
          <button type="button" class="btn btn-outline" onclick="Drawer.close()">Cancel</button>
        </div>
      </form>
    `);

    document.getElementById('seasonForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const formData = new FormData(e.target);
      const data = {
        name: formData.get('name'),
        year: formData.get('year'),
        type: formData.get('type'),
        start_date: formData.get('start_date'),
        end_date: formData.get('end_date')
      };

      try {
        if (editId) {
          await API.seasons.update(editId, data);
          this.showToast('Season updated', 'success');
        } else {
          await API.seasons.create(data);
          this.showToast('Season created', 'success');
        }
        Drawer.close(true);
        this.refreshView();
      } catch (err) {
        this.showToast(err.message, 'error');
      }
    });
  },

  deleteSeason(id, btn) {
    this.softDelete({ btn, noun: 'Season', request: () => API.seasons.delete(id) });
  },

  async renderFamilies() {
    if (!Auth.requireRole('admin')) return;

    const main = document.getElementById('main');
    main.innerHTML = '<div class="loading">Loading...</div>';

    try {
      const data = await API.families.getAll();

      main.innerHTML = `
        <h1>Families</h1>
        <div class="card">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>User Email</th>
                <th>User Name</th>
              </tr>
            </thead>
            <tbody>
              ${data.families.map(f => `
                <tr>
                  <td><a href="#/families/${f.id}" class="link">${f.name}</a></td>
                  <td>${f.email ? `<a href="mailto:${f.email}" class="link">${f.email}</a>` : 'N/A'}</td>
                  <td>${f.user_name || 'N/A'}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
    } catch (err) {
      main.innerHTML = `<div class="alert alert-danger">${err.message}</div>`;
    }
  },

  async renderCoaches() {
    if (!Auth.requireRole('admin')) return;

    const main = document.getElementById('main');
    main.innerHTML = '<div class="loading">Loading...</div>';

    try {
      const [coachesData, usersData, teamsData] = await Promise.all([
        API.coaches.getAll(),
        API.auth.me(),
        API.teams.getAll()
      ]);

      main.innerHTML = `
        <div class="header-actions">
          <h1>Coaches</h1>
          <button class="btn btn-primary" onclick="App.showCoachForm()">+ New Coach</button>
        </div>
        <div class="card">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Phone</th>
                <th>Teams</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${coachesData.coaches.map(c => `
                <tr>
                  <td><a href="#/coaches/${c.id}" class="link">${c.name}</a></td>
                  <td>${c.email ? `<a href="mailto:${c.email}" class="link">${c.email}</a>` : 'N/A'}</td>
                  <td>${c.phone ? `<a href="tel:${c.phone}" class="link">${c.phone}</a>` : 'N/A'}</td>
                  <td>${c.teams ? c.teams.split(',').map(t => {
        const [tid, tname] = t.split(':');
        return `<a href="#/teams/${tid}" class="link">${tname}</a>`;
      }).join(', ') : 'None'}</td>
                  <td class="actions">
                    <button class="btn btn-outline" onclick="App.showCoachForm(${c.id})">Edit</button>
                    <button class="btn btn-danger" onclick="App.deleteCoach(${c.id}, this)">Delete</button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      `;
    } catch (err) {
      main.innerHTML = `<div class="alert alert-danger">${err.message}</div>`;
    }
  },

  async showCoachForm(editId = null) {
    let coach = null;
    let candidates = [];
    if (editId) {
      const coachesData = await API.coaches.getAll();
      coach = coachesData.coaches.find(c => c.id == editId);
    } else {
      try {
        candidates = (await API.coaches.candidates()).candidates;
      } catch (err) {
        this.showToast(err.message, 'error');
        return;
      }
    }
    const isAdmin = Auth.isAdmin();

    Drawer.open(editId ? 'Edit Coach' : 'New Coach', `
      <form id="coachForm">
        ${!editId ? `
          <div class="form-group">
            <label>Person *</label>
            <select name="user_id" ${isAdmin ? '' : 'required'}>
              <option value="">${isAdmin ? '+ New person (create login)' : 'Select a person...'}</option>
              ${candidates.map(u => `
                <option value="${u.id}" data-name="${escapeHtml(u.name)}" data-phone="${escapeHtml(u.phone)}">
                  ${escapeHtml(u.name)}${u.family_name ? ` — ${escapeHtml(u.family_name)} family` : ''} (${escapeHtml(u.email)})
                </option>
              `).join('')}
            </select>
          </div>
        ` : ''}
        <div class="form-group">
          <label>Name *</label>
          <input type="text" name="name" value="${escapeHtml(coach?.name)}" required>
        </div>
        <div class="form-group">
          <label>Phone</label>
          <input type="tel" name="phone" value="${escapeHtml(coach?.phone)}">
        </div>
        ${!editId && isAdmin ? `
          <div id="coachNewAccount">
            <div class="form-group">
              <label>Email *</label>
              <input type="email" name="email" autocomplete="off" required>
            </div>
            <div class="form-group">
              <label>Temporary password *</label>
              <input type="password" name="password" autocomplete="new-password" required>
            </div>
          </div>
        ` : ''}
        <div class="drawer-actions">
          <button type="submit" class="btn btn-primary">${editId ? 'Update' : 'Create'}</button>
          <button type="button" class="btn btn-outline" onclick="Drawer.close()">Cancel</button>
        </div>
      </form>
    `);

    const form = document.getElementById('coachForm');
    const select = form.elements.user_id;
    const newAccount = document.getElementById('coachNewAccount');
    if (select) {
      // Picking an existing person prefills name/phone and hides the new-account fields.
      const sync = () => {
        const opt = select.selectedOptions[0];
        const existing = !!select.value;
        if (existing) {
          form.elements.name.value = opt.dataset.name;
          form.elements.phone.value = opt.dataset.phone;
        }
        if (newAccount) {
          newAccount.style.display = existing ? 'none' : '';
          newAccount.querySelectorAll('input').forEach(i => { i.required = !existing; i.disabled = existing; });
        }
      };
      select.addEventListener('change', sync);
      sync();
    }

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const formData = new FormData(form);
      const data = {
        name: formData.get('name'),
        phone: formData.get('phone')
      };
      if (!editId) {
        const uid = parseInt(formData.get('user_id'));
        if (uid) {
          data.user_id = uid;
        } else {
          data.email = formData.get('email');
          data.password = formData.get('password');
        }
      }

      try {
        if (editId) {
          await API.coaches.update(editId, data);
          this.showToast('Coach updated', 'success');
        } else {
          await API.coaches.create(data);
          this.showToast('Coach created', 'success');
        }
        Drawer.close(true);
        this.refreshView();
      } catch (err) {
        this.showToast(err.message, 'error');
      }
    });
  },

  deleteCoach(id, btn) {
    this.softDelete({ btn, noun: 'Coach', request: () => API.coaches.delete(id) });
  },

  async renderCoachDetail(id) {
    if (!Auth.requireAuth()) return;

    const main = document.getElementById('main');
    main.innerHTML = '<div class="loading">Loading...</div>';

    try {
      const data = await API.request(`/api/coaches/${id}`);
      const { coach } = data;

      const teamLinks = coach.teams
        ? coach.teams.split(',').map(t => {
          const [tid, tname] = t.split(':');
          return `<a href="#/teams/${tid}" class="link">${tname}</a>`;
        }).join(', ')
        : 'None';

      main.innerHTML = `
        <div class="header-actions">
          <h1>${coach.name}</h1>
          <div>
            ${Auth.can('coaches', 'edit') ? `<button class="btn btn-outline" onclick="App.showCoachForm(${coach.id})">Edit</button>` : ''}
            <button class="btn btn-outline" onclick="Router.navigate('/coaches')">Back to Coaches</button>
          </div>
        </div>
        <div class="card">
          <h2>Coach Info</h2>
          <p><strong>Phone:</strong> ${coach.phone || 'N/A'}</p>
          <p><strong>Email:</strong> ${coach.email ? `<a href="mailto:${coach.email}" class="link">${coach.email}</a>` : 'N/A'}</p>
          <p><strong>User Account:</strong> ${coach.user_name || 'N/A'}</p>
          <p><strong>Teams Assigned:</strong> ${teamLinks}</p>
        </div>
      `;
    } catch (err) {
      main.innerHTML = `<div class="alert alert-danger">${err.message}</div>`;
    }
  },

  useScheduleSuggestion(index) {
    const suggestion = this._scheduleSuggestions?.[index];
    if (!suggestion) return;
    this.showGameForm(null, null, { prefill: suggestion });
  },

  async renderMySchedule() {
    if (!Auth.requireAuth()) return;
    if (!Auth.isCoach()) {
      Router.navigate('/dashboard');
      return;
    }

    const main = document.getElementById('main');
    main.innerHTML = '<div class="loading">Loading...</div>';

    try {
      const data = await API.coachSchedule.get();
      const { games = [], events = [], preferences = null, suggestions = [] } = data;
      const e = this.escapeHtml;
      const today = this.localDateString(new Date());
      const upcomingGames = games.filter(game => game.game_date >= today);
      const upcomingEvents = events.filter(event => event.event_date >= today);
      const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
      const selectedDays = new Set(preferences?.preferred_days || []);
      const startTime = preferences?.preferred_start_time || '18:00';
      const endTime = preferences?.preferred_end_time || '19:30';
      const location = preferences?.preferred_location || '';
      this._scheduleSuggestions = suggestions;

      main.innerHTML = `
        <div class="header-actions">
          <h1>My Schedule</h1>
          <div class="quick-actions">
            <button class="btn btn-outline" onclick="App.refreshView()">Refresh</button>
          </div>
        </div>
        <div class="coach-schedule-layout">
          <form id="coachPreferencesForm" class="card">
            <h2>Preferred options</h2>
            <p class="muted">Save your preferred days and time window to get open-slot suggestions.</p>
            <fieldset class="preference-days">
              <legend>Preferred days</legend>
              ${dayNames.map((day, index) => `
                <label class="preference-day">
                  <input type="checkbox" name="preferred_days" value="${index}" ${selectedDays.has(index) ? 'checked' : ''}>
                  <span>${day}</span>
                </label>
              `).join('')}
            </fieldset>
            <div class="preference-time-grid">
              <div class="form-group">
                <label for="preferredStartTime">Preferred start</label>
                <input id="preferredStartTime" name="preferred_start_time" type="time" value="${e(startTime)}">
              </div>
              <div class="form-group">
                <label for="preferredEndTime">Preferred end</label>
                <input id="preferredEndTime" name="preferred_end_time" type="time" value="${e(endTime)}">
              </div>
            </div>
            <div class="form-group">
              <label for="preferredLocation">Preferred location (optional)</label>
              <input id="preferredLocation" name="preferred_location" type="text" maxlength="255" value="${e(location)}" placeholder="e.g. Evergreen">
            </div>
            <button type="submit" class="btn btn-primary">Save preferences</button>
          </form>
          <div class="card">
            <h2>Suggested slots</h2>
            <p class="muted">Open dates matching your preferences.</p>
            ${suggestions.length ? `
              <div class="suggestion-list">
                ${suggestions.map((suggestion, index) => `
                  <div class="suggestion-item">
                    <div class="game-date">${e(suggestion.game_date)} · ${e(suggestion.start_time)}–${e(suggestion.end_time)}</div>
                    <div>${e(suggestion.location)}</div>
                    <div class="suggestion-reason">${e(suggestion.reason)}</div>
                    ${Auth.can('games', 'create') ? `<button type="button" class="btn btn-outline" onclick="App.useScheduleSuggestion(${index})">Use this slot</button>` : ''}
                  </div>
                `).join('')}
              </div>
            ` : `<p class="empty-state">${selectedDays.size ? 'No open slots match your preferences in the next eight weeks.' : 'Choose at least one preferred day to see suggestions.'}</p>`}
          </div>
        </div>
        <div class="card">
          <h2>Upcoming games and events</h2>
          <div id="coachScheduleList">
            ${this.renderScheduleList(upcomingGames, upcomingEvents)}
          </div>
        </div>
      `;

      const form = document.getElementById('coachPreferencesForm');
      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        const submitButton = form.querySelector('button[type="submit"]');
        const formData = new FormData(form);
        submitButton.disabled = true;
        try {
          await API.coachSchedule.updatePreferences({
            preferred_days: formData.getAll('preferred_days').map(Number),
            preferred_start_time: formData.get('preferred_start_time'),
            preferred_end_time: formData.get('preferred_end_time'),
            preferred_location: formData.get('preferred_location')
          });
          this.showToast('Preferences saved', 'success');
          await this.renderMySchedule();
        } catch (err) {
          this.showToast(err.message, 'error');
          submitButton.disabled = false;
        }
      });
    } catch (err) {
      main.innerHTML = `<div class="alert alert-danger">${this.escapeHtml(err.message)}</div>`;
    }
  },

  async renderSettings() {
    if (!Auth.requireRole('admin')) return;

    const main = document.getElementById('main');
    main.innerHTML = '<div class="loading">Loading...</div>';

    try {
      const data = await API.settings.get();

      main.innerHTML = `
        <h1>Settings</h1>
        
        <div class="card">
          <h2>Travel Time Settings</h2>
          <form id="settingsForm">
            <div class="form-group">
              <label>VSC Home Location Name</label>
              <input type="text" name="home_location" value="${data.settings.home_location || 'Evergreen'}" placeholder="e.g., Evergreen">
            </div>
            <div class="form-group">
              <label>Same Location Travel Time (minutes)</label>
              <input type="number" name="travel_time_same_location" value="${data.settings.travel_time_same_location || 0}" min="0">
            </div>
            <div class="form-group">
              <label>Different Location Travel Time (minutes)</label>
              <input type="number" name="travel_time_different_location" value="${data.settings.travel_time_different_location || 90}" min="0">
            </div>
            <div class="form-group">
              <label>Default Game Duration (minutes)</label>
              <input type="number" name="default_game_duration" value="${data.settings.default_game_duration || 90}" min="30">
            </div>
            <button type="submit" class="btn btn-primary">Save Settings</button>
          </form>
        </div>

        <div class="card">
          <h2>Import / Export</h2>
          <div class="actions">
            <button class="btn btn-secondary" onclick="App.exportData()">Export Data</button>
            <button class="btn btn-outline" onclick="document.getElementById('importFile').click()">Import Data</button>
            <input type="file" id="importFile" accept=".json" style="display:none" onchange="App.importData(this)">
          </div>
        </div>
      `;

      document.getElementById('settingsForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const formData = new FormData(e.target);

        try {
          await API.settings.update('home_location', formData.get('home_location'));
          await API.settings.update('travel_time_same_location', formData.get('travel_time_same_location'));
          await API.settings.update('travel_time_different_location', formData.get('travel_time_different_location'));
          await API.settings.update('default_game_duration', formData.get('default_game_duration'));
          this.showToast('Settings saved', 'success');
        } catch (err) {
          this.showToast(err.message, 'error');
        }
      });
    } catch (err) {
      main.innerHTML = `<div class="alert alert-danger">${err.message}</div>`;
    }
  },

  async exportData() {
    try {
      const data = await API.settings.export();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `vsc-backup-${new Date().toISOString().split('T')[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);
      this.showToast('Data exported', 'success');
    } catch (err) {
      this.showToast(err.message, 'error');
    }
  },

  async importData(input) {
    const file = input.files[0];
    if (!file) return;

    try {
      const text = await file.text();
      const data = JSON.parse(text);
      await API.settings.import(data);
      this.showToast('Data imported', 'success');
    } catch (err) {
      this.showToast(err.message, 'error');
    }
    input.value = '';
  },

  showModal(title, content) {
    document.getElementById('modalTitle').textContent = title;
    document.getElementById('modalBody').innerHTML = content;
    document.getElementById('modal').classList.remove('hidden');
  },

  async showGameDetailsModal(gameId) {
    try {
      const gamesData = await API.games.getAll();
      const game = gamesData.games.find(g => g.id == gameId);
      if (!game) {
        this.showToast('Game not found', 'error');
        return;
      }

      const canEditGame = Auth.can('games', 'edit');
      const e = this.escapeHtml;
      const content = `
        <div class="form-group">
          <label>Date</label>
          <p>${e(game.game_date)}</p>
        </div>
        <div class="form-group">
          <label>Time</label>
          <p>${e(game.start_time)} - ${e(game.end_time)}</p>
        </div>
        <div class="form-group">
          <label>Team</label>
          <p>${e(game.team_name)}</p>
        </div>
        <div class="form-group">
          <label>Opponent</label>
          <p>${e(game.opponent_name)}</p>
        </div>
        <div class="form-group">
          <label>Location</label>
          <p>${game.location ? `<a href="https://maps.google.com/?q=${encodeURIComponent(game.location)}" target="_blank" rel="noopener" class="link">${e(game.location)}</a>` : 'TBD'}</p>
        </div>
        <div class="form-group">
          <label>Season</label>
          <p>${e(game.season_name) || 'N/A'}</p>
        </div>
        ${game.notes ? `
        <div class="form-group">
          <label>Notes</label>
          <p>${e(game.notes)}</p>
        </div>
        ` : ''}
        ${game.has_conflict ? `
        <div class="alert alert-danger">
          <strong>Conflict:</strong> This game has scheduling conflicts
        </div>
        ` : ''}
        <div style="margin-top: 1rem;">
          ${canEditGame ? `<button class="btn btn-primary" onclick="App.showGameForm(${Number(game.id)})">Edit</button>` : ''}
          <button class="btn btn-outline" onclick="closeModal()">Close</button>
        </div>
      `;

      this.showModal('Game Details', content);
    } catch (err) {
      this.showToast(err.message, 'error');
    }
  },

  // Admin user management page: lists all users with role editor and permission grid
  async renderUsers() {
    if (!Auth.requireAuth()) return;
    if (!Auth.isAdmin()) { Router.navigate('/dashboard'); return; }

    const main = document.getElementById('main');
    main.innerHTML = '<div class="loading">Loading...</div>';

    const RESOURCES = ['games', 'events', 'players', 'families', 'coaches', 'teams', 'opponents', 'seasons', 'settings', 'users'];
    const ACTIONS = ['view', 'create', 'edit', 'delete'];
    const ROLES = ['admin', 'coach', 'family', 'pending'];

    try {
      const { users } = await API.users.getAll();
      // Cache for edit/delete modals to look up user details by id
      this._usersCache = users;

      // Separate pending users to highlight them at the top
      const pending = users.filter(u => u.role === 'pending');
      const active = users.filter(u => u.role !== 'pending');
      const sorted = [...pending, ...active];

      main.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.5rem;">
          <h1>User Management</h1>
          <button class="btn btn-primary" onclick="App.showUserForm()">+ Add User</button>
        </div>
        ${pending.length > 0 ? `<p class="alert alert-warning">${pending.length} account(s) pending approval</p>` : ''}
        <div id="usersList"></div>
      `;

      const list = document.getElementById('usersList');

      sorted.forEach(user => {
        const card = document.createElement('div');
        card.className = 'card';
        card.style.marginBottom = '1.5rem';
        card.dataset.userId = user.id;

        // Build permission checkbox rows for each resource
        const permRows = RESOURCES.map(resource => {
          const perms = user.permissions[resource] || {};
          const cells = ACTIONS.map(action => `
            <td style="text-align:center;">
              <input type="checkbox" data-resource="${resource}" data-action="${action}"
                ${perms[action] ? 'checked' : ''}
                ${user.role === 'admin' ? 'disabled title="Admins have all permissions"' : ''}
                onchange="App.saveUserPermissions(${user.id})">
            </td>
          `).join('');
          return `<tr><td style="padding:4px 8px;text-transform:capitalize;">${resource}</td>${cells}</tr>`;
        }).join('');
        const isAdmin = user.role === 'admin';
        const bulkActions = isAdmin ? '' : `
          <tr>
            <td style="padding:4px 8px;"></td>
            <td colspan="4" style="text-align:center;padding:2px 4px;">
              <button onclick="App.grantAllPermissions(${user.id})"
                style="padding:2px 10px;font-size:0.78rem;background:var(--accent-dim);color:var(--on-accent);border:none;border-radius:var(--radius-sm);cursor:pointer;">Grant All</button>
              <button onclick="App.clearAllPermissions(${user.id})"
                style="padding:2px 10px;font-size:0.78rem;background:var(--danger);color:var(--on-danger);border:none;border-radius:var(--radius-sm);margin-left:4px;cursor:pointer;">Clear All</button>
            </td>
          </tr>`;

        // No delete button on the logged-in admin's own card (API blocks it too)
        const isSelf = user.id === Auth.currentUser.id;
        card.innerHTML = `
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.5rem;">
            <div>
              <strong>${escapeHtml(user.name)}</strong>
              <span style="color:var(--text-dim);margin-left:0.5rem;">${escapeHtml(user.email)}</span>
            </div>
            <div style="display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap;">
              <label style="color:var(--text-dim);font-size:0.85rem;">Role:</label>
              <select data-user-id="${user.id}" onchange="App.saveUserRole(${user.id}, this.value)"
                style="padding:4px 8px;background:var(--surface);color:var(--text);border:1px solid var(--border);border-radius:6px;">
                ${ROLES.map(r => `<option value="${r}" ${user.role === r ? 'selected' : ''}>${r}</option>`).join('')}
              </select>
              <button class="btn btn-outline" style="padding:4px 14px;font-size:0.85rem;" onclick="App.showUserForm(${user.id})">Edit</button>
              ${isSelf ? '' : `<button class="btn btn-danger" style="padding:4px 14px;font-size:0.85rem;" onclick="App.confirmDeleteUser(${user.id})">Delete</button>`}
            </div>
          </div>
          <details style="margin-top:1rem;">
            <summary style="cursor:pointer;color:var(--text-dim);font-size:0.9rem;">Permissions</summary>
            <table style="margin-top:0.75rem;width:100%;border-collapse:collapse;font-size:0.85rem;">
              <thead>
                <tr>
                  <th style="text-align:left;padding:4px 8px;">Resource</th>
                  ${ACTIONS.map(a => `<th style="text-align:center;padding:4px 8px;text-transform:capitalize;">${a}</th>`).join('')}
                </tr>
              </thead>
              <tbody>
                ${bulkActions}
                ${permRows}
              </tbody>
            </table>
          </details>
        `;

        list.appendChild(card);
      });

    } catch (err) {
      main.innerHTML = `<div class="alert alert-danger">${err.message}</div>`;
    }
  },

  // Save an updated role for a user, then refresh their card's permission checkboxes
  async saveUserRole(userId, role) {
    try {
      await API.users.updateRole(userId, role);
      this.showToast('Role updated', 'success');
      this.renderUsers();
    } catch (err) {
      this.showToast(err.message, 'error');
    }
  },

  // Read all permission checkboxes for a user and save them in one call
  async saveUserPermissions(userId) {
    const card = document.querySelector(`[data-user-id="${userId}"]`)?.closest('.card')
      || document.querySelector(`.card[data-user-id="${userId}"]`)
      || Array.from(document.querySelectorAll('.card')).find(c => c.dataset.userId == userId);
    if (!card) return;

    const permissions = {};
    card.querySelectorAll('input[type="checkbox"][data-resource]').forEach(cb => {
      const { resource, action } = cb.dataset;
      if (!permissions[resource]) permissions[resource] = {};
      permissions[resource][action] = cb.checked;
    });

    try {
      await API.users.updatePermissions(userId, permissions);
      this.showToast('Permissions saved', 'success');
    } catch (err) {
      this.showToast(err.message, 'error');
    }
  },

  // Toggle every permission checkbox on a user's card to checked and save.
  // The buttons are only rendered for non-admins (admins' permissions are
  // derived from role), so this won't normally run for an admin card.
  async grantAllPermissions(userId) {
    const card = Array.from(document.querySelectorAll('.card')).find(c => c.dataset.userId == userId);
    if (!card) return;
    card.querySelectorAll('input[type="checkbox"][data-resource]').forEach(cb => { cb.checked = true; });
    await this.saveUserPermissions(userId);
  },

  // Toggle every permission checkbox on a user's card to unchecked and save.
  // The buttons are only rendered for non-admins (admins' permissions are
  // derived from role), so this won't normally run for an admin card.
  async clearAllPermissions(userId) {
    const card = Array.from(document.querySelectorAll('.card')).find(c => c.dataset.userId == userId);
    if (!card) return;
    card.querySelectorAll('input[type="checkbox"][data-resource]').forEach(cb => { cb.checked = false; });
    await this.saveUserPermissions(userId);
  },

  // Create (no editId) or edit (editId) a user account. Role is only chosen on
  // create — existing users' roles are changed via the card's role dropdown.
  showUserForm(editId) {
    const user = editId ? (this._usersCache || []).find(u => u.id === editId) : null;
    if (editId && !user) return;

    this.showModal(editId ? 'Edit User' : 'New User', `
      <form id="userForm">
        <div class="form-group">
          <label>Name *</label>
          <input type="text" name="name" required value="${user ? escapeHtml(user.name) : ''}">
        </div>
        <div class="form-group">
          <label>Email *</label>
          <input type="email" name="email" required value="${user ? escapeHtml(user.email) : ''}">
        </div>
        <div class="form-group">
          <label>Phone</label>
          <input type="tel" name="phone" value="${user && user.phone ? escapeHtml(user.phone) : ''}">
        </div>
        <div class="form-group">
          <label>${editId ? 'New Password (leave blank to keep current)' : 'Password *'}</label>
          <input type="password" name="password" ${editId ? '' : 'required'} autocomplete="new-password">
        </div>
        ${editId ? '' : `
        <div class="form-group">
          <label>Role *</label>
          <select name="role">
            <option value="family">family</option>
            <option value="coach">coach</option>
            <option value="admin">admin</option>
            <option value="pending">pending</option>
          </select>
        </div>`}
        <button type="submit" class="btn btn-primary">${editId ? 'Save' : 'Create User'}</button>
        <button type="button" class="btn btn-outline" onclick="closeModal()">Cancel</button>
      </form>
    `);

    document.getElementById('userForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const formData = new FormData(e.target);
      const data = {
        name: formData.get('name'),
        email: formData.get('email'),
        phone: formData.get('phone') || null,
      };
      const password = formData.get('password');
      if (password) data.password = password;

      try {
        if (editId) {
          await API.users.update(editId, data);
          this.showToast('User updated', 'success');
        } else {
          data.role = formData.get('role');
          await API.users.create(data);
          this.showToast('User created', 'success');
        }
        closeModal();
        this.renderUsers();
      } catch (err) {
        this.showToast(err.message, 'error');
      }
    });
  },

  // Confirmation popup before deleting a user. The warning spells out what
  // the cascade removes for family/coach accounts.
  confirmDeleteUser(userId) {
    const user = (this._usersCache || []).find(u => u.id === userId);
    if (!user) return;

    const cascadeWarning = {
      family: 'This will also permanently delete their family profile, all of their players, and those players\' team assignments.',
      coach: 'This will also permanently delete their coach record and team assignments.',
    }[user.role] || 'This action cannot be undone.';

    this.showModal('Delete User', `
      <p>Are you sure you want to delete <strong>${escapeHtml(user.name)}</strong>
        <span style="color:var(--text-dim);">(${escapeHtml(user.email)})</span>?</p>
      <p class="alert alert-warning" style="margin-top:0.75rem;">${cascadeWarning}</p>
      <div style="display:flex;gap:0.5rem;margin-top:1rem;">
        <button class="btn btn-danger" onclick="App.deleteUser(${user.id})">Delete User</button>
        <button class="btn btn-outline" onclick="closeModal()">Cancel</button>
      </div>
    `);
  },

  async deleteUser(userId) {
    try {
      await API.users.delete(userId);
      closeModal();
      this.showToast('User deleted', 'success');
      this.renderUsers();
    } catch (err) {
      this.showToast(err.message, 'error');
    }
  },

  async renderEvents() {
    if (!Auth.requireAuth()) return;

    const main = document.getElementById('main');
    main.innerHTML = '<div class="loading">Loading...</div>';

    try {
      const data = await API.events.getAll();

      main.innerHTML = `
        <div class="header-actions">
          <h1>Events</h1>
          ${Auth.can('events', 'create') ? `<button class="btn btn-primary" onclick="App.showEventForm()">+ New Event</button>` : ''}
        </div>
        <div class="card">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Time</th>
                <th>Name</th>
                <th>Type</th>
                <th>Location</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${data.events.map(event => `
                <tr>
                  <td>${event.event_date}</td>
                  <td>${event.start_time || '—'} — ${event.end_time || '—'}</td>
                  <td>${event.name}</td>
                  <td><span class="event-type-badge event-type-${event.event_type}">${event.event_type}</span></td>
                  <td>${event.location || '—'}</td>
                  <td class="actions">
                    ${Auth.can('events', 'edit') ? `<button class="btn btn-outline" onclick="App.showEventForm(${event.id})">Edit</button>` : ''}
                    ${Auth.can('events', 'delete') ? `<button class="btn btn-danger" onclick="App.deleteEvent(${event.id}, this)">Delete</button>` : ''}
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
          ${data.events.length === 0 ? '<p class="empty-state">No events scheduled</p>' : ''}
        </div>
      `;
    } catch (err) {
      main.innerHTML = `<div class="alert alert-danger">${err.message}</div>`;
    }
  },

  async showEventForm(editId = null, prefillDate = null, { onClose = null } = {}) {
    let event = null;
    if (editId) {
      const data = await API.events.getOne(editId);
      event = data.event;
    }

    Drawer.open(editId ? 'Edit Event' : 'New Event', `
      <form id="eventForm">
        <input type="hidden" name="id" value="${editId || ''}">
        <div class="form-group">
          <label>Name *</label>
          <input type="text" name="name" value="${escapeHtml(event?.name)}" required placeholder="e.g., Fall Tournament">
        </div>
        <div class="form-group">
          <label>Date *</label>
          <input type="date" name="event_date" value="${escapeHtml(event?.event_date || prefillDate)}" required>
        </div>
        <div class="form-group" style="display:flex;gap:1rem;">
          <div style="flex:1;">
            <label>Start Time</label>
            <input type="time" name="start_time" value="${escapeHtml(event?.start_time)}">
          </div>
          <div style="flex:1;">
            <label>End Time</label>
            <input type="time" name="end_time" value="${escapeHtml(event?.end_time)}">
          </div>
        </div>
        <div class="form-group">
          <label>Type *</label>
          <select name="event_type" required>
            <option value="tournament" ${event?.event_type === 'tournament' ? 'selected' : ''}>Tournament</option>
            <option value="party" ${event?.event_type === 'party' ? 'selected' : ''}>Party</option>
            <option value="meeting" ${event?.event_type === 'meeting' ? 'selected' : ''}>Meeting</option>
            <option value="practice" ${event?.event_type === 'practice' ? 'selected' : ''}>Practice</option>
            <option value="other" ${event?.event_type === 'other' ? 'selected' : ''}>Other</option>
          </select>
        </div>
        <div class="form-group">
          <label>Location</label>
          <input type="text" name="location" value="${escapeHtml(event?.location)}" placeholder="e.g., City Park Field">
        </div>
        <div class="form-group">
          <label>Description</label>
          <textarea name="description" placeholder="Event details">${escapeHtml(event?.description)}</textarea>
        </div>
        <div class="form-group">
          <label>Notes</label>
          <textarea name="notes" placeholder="Additional notes">${escapeHtml(event?.notes)}</textarea>
        </div>
        <div class="drawer-actions">
          <button type="submit" class="btn btn-primary">${editId ? 'Update' : 'Create'}</button>
          <button type="button" class="btn btn-outline" onclick="Drawer.close()">Cancel</button>
        </div>
      </form>
    `, { onClose });

    document.getElementById('eventForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const formData = new FormData(e.target);
      const data = {
        name: formData.get('name'),
        event_date: formData.get('event_date'),
        start_time: formData.get('start_time') || null,
        end_time: formData.get('end_time') || null,
        event_type: formData.get('event_type'),
        location: formData.get('location') || null,
        description: formData.get('description') || null,
        notes: formData.get('notes') || null
      };

      try {
        if (editId) {
          await API.events.update(editId, data);
          this.showToast('Event updated', 'success');
        } else {
          await API.events.create(data);
          this.showToast('Event created', 'success');
        }
        Drawer.close(true);
        this.refreshView();
      } catch (err) {
        this.showToast(err.message, 'error');
      }
    });
  },

  deleteEvent(id, btn) {
    this.softDelete({
      btn,
      noun: 'Event',
      request: () => API.events.delete(id),
      after: async () => {
        if (window.calendar) {
          const eventsData = await API.events.getAll();
          window.calendar.setEvents(eventsData.events);
        }
      }
    });
  },

  async showEventDetailsModal(eventId) {
    try {
      const data = await API.events.getOne(eventId);
      const event = data.event;

      const canEditEvent = Auth.can('events', 'edit');
      const content = `
        <div class="form-group">
          <label>Name</label>
          <p>${event.name}</p>
        </div>
        <div class="form-group">
          <label>Date</label>
          <p>${event.event_date}</p>
        </div>
        <div class="form-group">
          <label>Time</label>
          <p>${event.start_time || '—'} — ${event.end_time || '—'}</p>
        </div>
        <div class="form-group">
          <label>Type</label>
          <p><span class="event-type-badge event-type-${event.event_type}">${event.event_type}</span></p>
        </div>
        <div class="form-group">
          <label>Location</label>
          <p>${event.location || '—'}</p>
        </div>
        ${event.description ? `
        <div class="form-group">
          <label>Description</label>
          <p>${event.description}</p>
        </div>
        ` : ''}
        ${event.notes ? `
        <div class="form-group">
          <label>Notes</label>
          <p>${event.notes}</p>
        </div>
        ` : ''}
        <div style="margin-top: 1rem;">
          ${canEditEvent ? `<button class="btn btn-primary" onclick="closeModal(); App.showEventForm(${event.id})">Edit</button>` : ''}
          <button class="btn btn-outline" onclick="closeModal()">Close</button>
        </div>
      `;

      this.showModal('Event Details', content);
    } catch (err) {
      this.showToast(err.message, 'error');
    }
  },

  // Toasts stack inside #toast. Returns { dismiss }. Options:
  //   duration (ms, default 3000), action { label, onClick }, onExpire (runs on timeout only).
  showToast(message, type = 'success', { duration = 3000, action = null, onExpire = null } = {}) {
    const stack = document.getElementById('toast');
    const el = document.createElement('div');
    el.className = `toast toast-${type}`;
    el.setAttribute('role', type === 'error' ? 'alert' : 'status');

    const msg = document.createElement('span');
    msg.className = 'toast-msg';
    msg.textContent = message;
    el.appendChild(msg);

    const bar = document.createElement('span');
    bar.className = 'toast-progress';
    bar.style.animationDuration = `${duration}ms`;
    el.appendChild(bar);

    let timer = null;
    const dismiss = () => {
      clearTimeout(timer);
      el.remove();
    };

    if (action) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'toast-action';
      btn.textContent = action.label;
      btn.addEventListener('click', () => action.onClick());
      el.insertBefore(btn, bar);
    }

    stack.appendChild(el);
    timer = setTimeout(() => {
      dismiss();
      if (onExpire) onExpire();
    }, duration);
    return { dismiss, expire: () => { dismiss(); if (onExpire) onExpire(); } };
  },

  // Deferred delete: hide the row now, send the API call when the Undo toast
  // expires (or when flushPendingDeletes() runs). Undo => no request at all.
  pendingDeletes: new Set(),

  softDelete({ btn, noun, request, after }) {
    const row = btn ? btn.closest('tr') : null;
    if (row) row.style.display = 'none';

    const entry = { settled: false };
    const restore = () => {
      if (row && row.isConnected) row.style.display = '';
      else this.refreshView();
    };
    const settle = () => {
      if (entry.settled) return false;
      entry.settled = true;
      this.pendingDeletes.delete(entry);
      return true;
    };

    const commit = async () => {
      if (!settle()) return;
      toast.dismiss();
      try {
        await request();
        if (row) row.remove();
        this.showToast(`${noun} deleted`, 'success');
        if (after) await after();
      } catch (err) {
        restore();
        this.showToast(err.message, 'error');
      }
    };
    entry.commit = commit;

    const toast = this.showToast(`${noun} deleted`, 'success', {
      duration: 5000,
      action: {
        label: 'Undo',
        onClick: () => {
          if (!settle()) return;
          toast.dismiss();
          restore();
        }
      },
      onExpire: commit
    });
    this.pendingDeletes.add(entry);
  },

  // Send every pending delete now (route change / page unload).
  flushPendingDeletes() {
    return Promise.all([...this.pendingDeletes].map(e => e.commit()));
  }
};

window.closeModal = () => {
  document.getElementById('modal').classList.add('hidden');
};

document.addEventListener('DOMContentLoaded', () => App.init());
