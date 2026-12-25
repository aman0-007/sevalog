const { esc } = Utils;

// ==========================================
// COMMUNITY.JS (Real API Integration & PWA Tab Switcher)
// ==========================================

// Global Mobile Tab Switcher: Immediately available regardless of lifecycle state
window.switchCommunityTab = function(target) {
    const communityGrid = document.getElementById('community-grid');
    const feedBtn = document.getElementById('tab-btn-feed');
    const lbBtn = document.getElementById('tab-btn-leaderboard');

    if (!communityGrid) return;

    if (target === 'leaderboard') {
        communityGrid.classList.remove('show-feed');
        communityGrid.classList.add('show-leaderboard');
        if (feedBtn) {
            feedBtn.classList.remove('active');
            feedBtn.setAttribute('aria-selected', 'false');
        }
        if (lbBtn) {
            lbBtn.classList.add('active');
            lbBtn.setAttribute('aria-selected', 'true');
        }
        // If board renderer exists and hasn't loaded, trigger load
        if (typeof window.renderCommunityBoard === 'function') {
            window.renderCommunityBoard(window.currentBoardFilter || 'global');
        }
    } else {
        communityGrid.classList.remove('show-leaderboard');
        communityGrid.classList.add('show-feed');
        if (lbBtn) {
            lbBtn.classList.remove('active');
            lbBtn.setAttribute('aria-selected', 'false');
        }
        if (feedBtn) {
            feedBtn.classList.add('active');
            feedBtn.setAttribute('aria-selected', 'true');
        }
    }

    if (typeof lucide !== 'undefined') lucide.createIcons();
};

window.onCommunityTabSwitched = function(target) {
    if (target === 'leaderboard' && typeof window.renderCommunityBoard === 'function') {
        window.renderCommunityBoard(window.currentBoardFilter || 'global');
    }
};

let communityInitialized = false;

async function initCommunity() {
    if (communityInitialized) return;
    communityInitialized = true;

    // 1. Auth Check
    if (!ApiClient.getToken()) return; // auth.js redirects

    // 2. Feed / leaderboard switch on small screens
    document.querySelectorAll('.comm-mobile-tab-btn').forEach((btn) => {
        btn.addEventListener('click', () => window.switchCommunityTab(btn.dataset.target || (btn.id === 'tab-btn-leaderboard' ? 'leaderboard' : 'feed')));
    });

    // 3. Render Real Activity Feed
    // quiet: refresh in the background, without a spinner and without an error over a feed that works
    async function renderFeed({ quiet = false } = {}) {
        const feedContainer = document.getElementById('live-feed');
        if (!feedContainer) return;
        if (!quiet) feedContainer.innerHTML = '<div class="loading-state"><i data-lucide="loader-2" class="spin"></i> Loading live feed...</div>';
        if (typeof lucide !== 'undefined') lucide.createIcons();
        
        try {
            const response = await ApiClient.request('/volunteer/feed?limit=15', 'GET');
            const posts = response.data || [];

            if (posts.length === 0) {
                feedContainer.innerHTML = `
                    <div class="empty-state-card">
                        <div class="empty-state-icon">
                            <i data-lucide="activity"></i>
                        </div>
                        <h4 class="empty-state-title">No Recent Activity</h4>
                        <p class="empty-state-desc">Live community actions and verified hours will appear here in real time as volunteers participate.</p>
                        <a href="my-events.html" class="empty-state-action">
                            <i data-lucide="calendar"></i> Explore Events
                        </a>
                    </div>
                `;
                if (typeof lucide !== 'undefined') lucide.createIcons();
                return;
            }

            feedContainer.innerHTML = posts.map(post => {
                const date = new Date(post.timestamp);
                const timeString = isNaN(date.getTime()) 
                    ? 'Just now' 
                    : date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
                const avatar = `${(post.first_name || 'V').charAt(0)}${post.last_name_initial || ''}`;

                return `
                <div class="feed-post">
                    <div class="post-header">
                        <div class="post-avatar">${esc(avatar)}</div>
                        <div class="post-meta">
                            <h4>${esc(VolunteerUI.personName(post))}</h4>
                            <span>${timeString}</span>
                        </div>
                    </div>
                    <div class="post-body">
                        ${esc(post.action || 'Participated in community service')} 
                        ${post.event_title ? `<br><span class="post-highlight">${esc(post.event_title)}</span>` : ''}
                    </div>
                </div>`;
            }).join('');

            if (typeof lucide !== 'undefined') lucide.createIcons();

        } catch (error) {
            console.error("Failed to load feed:", error);
            if (quiet) return;
            feedContainer.innerHTML = `
                <div class="empty-state-card">
                    <div class="empty-state-icon" style="color: #EF4444; background: rgba(239, 68, 68, 0.08);">
                        <i data-lucide="alert-circle"></i>
                    </div>
                    <h4 class="empty-state-title">Unable to Load Stream</h4>
                    <p class="empty-state-desc">We couldn't connect to the live community stream right now.</p>
                    <button class="empty-state-action" type="button" onclick="window.refreshCommunityFeed()">
                        <i data-lucide="refresh-cw"></i> Try Again
                    </button>
                </div>
            `;
            if (typeof lucide !== 'undefined') lucide.createIcons();
        }
    }

    // Expose refresh function
    window.refreshCommunityFeed = renderFeed;

    // 4. Leaderboard Logic
    const lbTabs = document.querySelectorAll('.lb-tab');
    const lbContent = document.getElementById('leaderboard-list');
    window.currentBoardFilter = 'global';

    async function renderBoard(filterType) {
        if (!lbContent) return;
        window.currentBoardFilter = filterType;
        const isStale = () => window.currentBoardFilter !== filterType;
        lbContent.innerHTML = '<div class="loading-state"><i data-lucide="loader-2" class="spin"></i> Loading rankings...</div>';
        if (typeof lucide !== 'undefined') lucide.createIcons();

        try {
            const response = await ApiClient.request(`/volunteer/leaderboard?type=${filterType}`, 'GET');
            if (isStale()) return;
            const data = response.data || [];

            if (data.length === 0) {
                lbContent.innerHTML = `
                    <div class="empty-state-card" style="border: none; padding: 32px 16px; box-shadow: none;">
                        <div class="empty-state-icon">
                            <i data-lucide="trophy"></i>
                        </div>
                        <h4 class="empty-state-title">No Leaderboard Data Yet</h4>
                        <p class="empty-state-desc">Ranks for this category will appear once service hours are recorded and verified.</p>
                    </div>
                `;
                if (typeof lucide !== 'undefined') lucide.createIcons();
                return;
            }

            lbContent.innerHTML = data.map((item, index) => {
                const rankClass = index < 3 ? `rank-${index + 1}` : '';
                return `
                    <div class="lb-row"${item.is_me ? ' style="background: rgba(59, 130, 246, 0.08);"' : ''}>
                        <div class="lb-rank ${rankClass}">#${index + 1}</div>
                        <div class="lb-user">
                            <div class="lb-user-avatar">${esc((item.first_name || 'V').charAt(0))}</div>
                            <div class="lb-user-info">
                                <h5>${esc(VolunteerUI.personName(item))}${item.is_me ? ' (you)' : ''}</h5>
                                <span>${esc(item.group_tag || 'Active Volunteer')}</span>
                            </div>
                        </div>
                        <div class="lb-score">${esc(Number(item.total_hours) || 0)} hrs</div>
                    </div>
                `;
            }).join('');

            if (typeof lucide !== 'undefined') lucide.createIcons();

        } catch (error) {
            console.error("Failed to load leaderboard:", error);
            if (isStale()) return;
            lbContent.innerHTML = `
                <div class="empty-state-card" style="border: none; padding: 32px 16px; box-shadow: none;">
                    <div class="empty-state-icon" style="color: #EF4444; background: rgba(239, 68, 68, 0.08);">
                        <i data-lucide="alert-circle"></i>
                    </div>
                    <h4 class="empty-state-title">Leaderboard Offline</h4>
                    <p class="empty-state-desc">Unable to retrieve rankings at this moment.</p>
                </div>
            `;
            if (typeof lucide !== 'undefined') lucide.createIcons();
        }
    }

    window.renderCommunityBoard = renderBoard;

    // Tab Listeners for Leaderboard (Global, City, College)
    lbTabs.forEach(tab => {
        const switchLbTab = () => {
            lbTabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            renderBoard(tab.dataset.board);
        };
        tab.addEventListener('click', switchLbTab);
    });

    // Initialize
    renderFeed();
    renderBoard('global'); // Default to global tab
    
    // Periodically refresh the live feed every 60 seconds
    setInterval(() => document.hidden || renderFeed({ quiet: true }), 60000);
}

// Lifecycle Safe Execution (works in cached PWA and normal navigation)
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initCommunity);
} else {
    initCommunity();
}
