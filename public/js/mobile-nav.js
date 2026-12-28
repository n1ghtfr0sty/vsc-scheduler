// Mobile bottom tab bar, floating "+" action and the sheet shared by "More" and "+".
// Rendered into #mobileNav by Auth.updateUI(); visibility at <=768px is pure CSS.
// All markup is static strings (no user content), so no escaping is needed.
const MobileNav = {
  // Secondary destinations listed in the "More" sheet, gated by view permission.
  MORE_LINKS: [
    { path: '/teams', label: 'Teams', resource: 'teams' },
    { path: '/opponents', label: 'Opponents', resource: 'opponents' },
    { path: '/seasons', label: 'Seasons', resource: 'seasons' },
    { path: '/players', label: 'Players', resource: 'players' },
    { path: '/families', label: 'Families', resource: 'families' },
    { path: '/coaches', label: 'Coaches', resource: 'coaches' },
    { path: '/settings', label: 'Settings', resource: 'settings' }
  ],

  // Create actions offered by the "+" sheet, gated by create permission.
  CREATE_ACTIONS: [
    { path: '/games/new', label: 'New game', resource: 'games' }
  ],

  init() {
    const root = document.getElementById('mobileNav');
    if (!root || root.dataset.bound) return;
    root.dataset.bound = '1';

    root.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-mobile-action]');
      if (btn) {
        const action = btn.dataset.mobileAction;
        if (action === 'more') this.openSheet('more');
        else if (action === 'create') this.openSheet('create');
        else if (action === 'logout') { this.closeSheet(); Auth.logout(); }
        else if (action === 'close') this.closeSheet();
        return;
      }
      // Any link inside the sheet closes it; the hash change does the navigation.
      if (e.target.closest('.mobile-sheet a')) this.closeSheet();
    });

    window.addEventListener('hashchange', () => this.closeSheet());
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') this.closeSheet();
    });
  },

  render() {
    const root = document.getElementById('mobileNav');
    if (!root) return;
    this.init();

    // Same rules as the desktop nav: logged out and pending users get nothing.
    if (!Auth.currentUser || Auth.isPending()) {
      root.innerHTML = '';
      root.classList.add('hidden');
      document.body.classList.remove('has-mobile-nav');
      return;
    }

    const canCreate = this.CREATE_ACTIONS.some(a => Auth.can(a.resource, 'create'));
    const moreLinks = this.MORE_LINKS.filter(l => Auth.can(l.resource, 'view'));
    if (Auth.isAdmin()) moreLinks.push({ path: '/users', label: 'Users' });

    const createItems = this.CREATE_ACTIONS
      .filter(a => Auth.can(a.resource, 'create'))
      .map(a => `<a href="#${a.path}">${a.label}</a>`).join('');
    const moreItems = moreLinks
      .map(l => `<a href="#${l.path}" data-nav="${l.path}">${l.label}</a>`).join('');

    root.classList.remove('hidden');
    document.body.classList.add('has-mobile-nav');
    root.innerHTML = `
      ${canCreate ? '<button type="button" class="mobile-fab" data-mobile-action="create" aria-label="Create new" aria-haspopup="true">+</button>' : ''}
      <div class="mobile-sheet-backdrop hidden" data-mobile-action="close"></div>
      <div class="mobile-sheet hidden" role="menu" id="mobileSheet">
        <div class="mobile-sheet-section" data-sheet="create">${createItems}</div>
        <div class="mobile-sheet-section" data-sheet="more">
          ${moreItems}
          <button type="button" data-mobile-action="logout">Logout (${Auth.currentUser.role})</button>
        </div>
      </div>
      <nav class="mobile-tabbar" aria-label="Primary">
        <a href="#/dashboard" data-nav="/dashboard">Dashboard</a>
        ${Auth.isCoach()
          ? '<a href="#/my-schedule" data-nav="/my-schedule">My Schedule</a>'
          : '<a href="#/schedule" data-nav="/schedule">Schedule</a>'}
        ${Auth.can('games', 'view') ? '<a href="#/games" data-nav="/games">Games</a>' : ''}
        <button type="button" data-mobile-action="more" aria-haspopup="true">More</button>
      </nav>
    `;
    // Highlight the tab for the current route (Router only runs on hashchange).
    const path = (window.location.hash.slice(1) || '/').split('?')[0];
    root.querySelectorAll('[data-nav]').forEach(l => l.classList.toggle('active', l.dataset.nav === path));
  },

  openSheet(which) {
    const root = document.getElementById('mobileNav');
    if (!root) return;
    root.querySelectorAll('[data-sheet]').forEach(s => {
      s.classList.toggle('hidden', s.dataset.sheet !== which);
    });
    root.querySelector('.mobile-sheet')?.classList.remove('hidden');
    root.querySelector('.mobile-sheet-backdrop')?.classList.remove('hidden');
  },

  closeSheet() {
    const root = document.getElementById('mobileNav');
    if (!root) return;
    root.querySelector('.mobile-sheet')?.classList.add('hidden');
    root.querySelector('.mobile-sheet-backdrop')?.classList.add('hidden');
  }
};

window.MobileNav = MobileNav;
