// Hide App Splash Loading Screen after 3 seconds so running bunny is fully visible
const appLoaderStartTime = Date.now();
function hideAppLoader() {
    const elapsed = Date.now() - appLoaderStartTime;
    const remaining = Math.max(0, 3000 - elapsed);
    setTimeout(() => {
        const loader = document.getElementById('app-loader-screen');
        if (loader && !loader.classList.contains('fade-out')) {
            loader.classList.add('fade-out');
            setTimeout(() => { if (loader.parentNode) loader.remove(); }, 500);
        }
    }, remaining);
}

if (document.fonts) {
    document.fonts.ready.then(() => { hideAppLoader(); });
}
window.addEventListener('load', () => {
    hideAppLoader();
});
setTimeout(hideAppLoader, 3000);

const socket = io();
let isAuthInitialized = false;

socket.on('connect', () => {
    if (isAuthInitialized && currentUserId && myUsername) {
        joinRoom();
    }
    socket.emit('getQuizPacks', (packs) => {
        if (Array.isArray(packs)) currentQuizPacks = packs;
    });
});
let player;
let isPlayerReady = false;
let isYoutubeApiLoaded = false;
let pendingVideoId = null;
let currentUserId = localStorage.getItem('musiclive_user_id') || null;
let myRole = localStorage.getItem('musiclive_user_role') || '';
let initialVideoId = '';
let myUsername = localStorage.getItem('musiclive_username') || '';
let myAvatarUrl = localStorage.getItem('musiclive_avatar_url') || '';
let myDisplayName = localStorage.getItem('musiclive_display_name') || '';
let myRawUsername = localStorage.getItem('musiclive_raw_username') || '';
let myPhone = localStorage.getItem('musiclive_phone') || '';
let pendingAvatarFile = null;
let myQuickLockType = localStorage.getItem('musiclive_quick_lock_type') || '';
let myQuickLockData = null;
try {
    const rawQLData = localStorage.getItem('musiclive_quick_lock_data');
    if (rawQLData) myQuickLockData = JSON.parse(rawQLData);
} catch (e) {
    myQuickLockData = null;
}


// null = tự động theo kích thước màn hình; true/false = người dùng đã tự thu gọn/mở rộng
let userSidebarMiniPref = null;
try {
    const savedPref = localStorage.getItem('musiclive_sidebar_mini');
    if (savedPref === 'true' || savedPref === 'false') userSidebarMiniPref = savedPref === 'true';
} catch (_) {}

function applySidebarMiniState(isMini) {
    const sb = document.getElementById('sidebar');
    if (!sb) return;
    sb.classList.toggle('mini', isMini);
    // .expanded-force vô hiệu hóa chế độ tự thu gọn ở màn hình 900px–1249px trong styles.css
    sb.classList.toggle('expanded-force', !isMini);
    const menuBtn = document.getElementById('menu-btn');
    if (menuBtn) {
        menuBtn.setAttribute('aria-expanded', String(!isMini));
        menuBtn.title = isMini ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên';
    }
}

function toggleSidebar() {
    const sb = document.getElementById('sidebar');
    if (!sb) return;
    const nextMini = !sb.classList.contains('mini');
    userSidebarMiniPref = nextMini;
    try {
        localStorage.setItem('musiclive_sidebar_mini', String(nextMini));
    } catch (_) {}
    applySidebarMiniState(nextMini);
}

function toggleLandscapeVideoInfo() {
    const leftCol = document.getElementById('left-column');
    if (!leftCol) return;
    const isCollapsed = leftCol.classList.toggle('video-info-collapsed');

    const expandIcon = document.getElementById('player-expand-icon');
    const expandText = document.getElementById('player-expand-text');
    const expandBtn = document.getElementById('btn-landscape-player-expand');

    if (isCollapsed) {
        if (expandIcon) expandIcon.textContent = 'close_fullscreen';
        if (expandText) expandText.textContent = 'Hiện thông tin';
        if (expandBtn) expandBtn.title = 'Hiện lại thông tin bài hát';
        if (typeof showToastNotification === 'function') {
            showToastNotification('📺 Đã mở rộng video toàn màn hình! Bấm lại để hiện thông tin bài hát.');
        }
    } else {
        if (expandIcon) expandIcon.textContent = 'open_in_full';
        if (expandText) expandText.textContent = 'Xem to';
        if (expandBtn) expandBtn.title = 'Phóng to video (ẩn thông tin)';
    }
}

// ============================================================
// CHẾ ĐỘ TẬP TRUNG (FOCUS MODE)
// ============================================================
function toggleFocusMode(forceState) {
    const isCurrentlyFocus = document.body.classList.contains('focus-mode');
    const newState = typeof forceState === 'boolean' ? forceState : !isCurrentlyFocus;

    const btn = document.getElementById('workspace-focus-tab');
    const label = document.getElementById('focus-mode-label');
    const icon = document.getElementById('focus-mode-icon');

    if (newState) {
        if (typeof showTab === 'function') {
            showTab('home');
        }
        document.body.classList.add('focus-mode');
        try {
            localStorage.setItem('musiclive_focus_mode', 'true');
        } catch (_) {}

        if (btn) {
            btn.classList.add('active');
            btn.setAttribute('aria-pressed', 'true');
            btn.title = 'Thoát chế độ tập trung (Esc)';
        }
        if (label) {
            label.textContent = 'Đang tập trung';
        }
        if (icon) {
            icon.textContent = 'filter_center_focus';
        }

        if (typeof showToastNotification === 'function') {
            showToastNotification('🎯 Đã bật chế độ tập trung (Nhấn Esc hoặc bấm lại nút để thoát)');
        }
    } else {
        document.body.classList.remove('focus-mode');
        try {
            localStorage.removeItem('musiclive_focus_mode');
        } catch (_) {}

        if (btn) {
            btn.classList.remove('active');
            btn.setAttribute('aria-pressed', 'false');
            btn.title = 'Bật/Tắt chế độ tập trung (Esc)';
        }
        if (label) {
            label.textContent = 'Tập trung';
        }
        if (icon) {
            icon.textContent = 'center_focus_strong';
        }

        if (typeof showToastNotification === 'function') {
            showToastNotification('✨ Đã thoát chế độ tập trung');
        }
    }

    if (window.LiquidGlass && typeof window.LiquidGlass.refresh === 'function') {
        window.LiquidGlass.refresh();
    }
}
window.toggleFocusMode = toggleFocusMode;

// Lắng nghe phím Esc để thoát chế độ tập trung
window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && document.body.classList.contains('focus-mode')) {
        const tag = document.activeElement ? document.activeElement.tagName.toLowerCase() : '';
        if (tag === 'input' || tag === 'textarea') {
            document.activeElement.blur();
            return;
        }
        toggleFocusMode(false);
    }
});

// Khôi phục chế độ tập trung nếu đã lưu
function initFocusMode() {
    try {
        if (localStorage.getItem('musiclive_focus_mode') === 'true') {
            const loginSec = document.getElementById('login-section');
            if (!loginSec || loginSec.classList.contains('hidden')) {
                toggleFocusMode(true);
            }
        }
    } catch (_) {}
}
document.addEventListener('DOMContentLoaded', initFocusMode);

function checkResponsiveSidebar() {
    // Desktop already has a chat column; leave the mobile overlay and mini-player mode.
    if (window.innerWidth >= 900 && chatBubbleOpen) {
        toggleChatBubble();
    }
    const sb = document.getElementById('sidebar');
    if (sb) {
        if (window.innerWidth < 900) {
            // Mobile: thanh điều hướng dưới đáy, không dùng chế độ mini
            sb.classList.remove('mini', 'expanded-force');
        } else if (userSidebarMiniPref !== null) {
            applySidebarMiniState(userSidebarMiniPref);
        } else {
            applySidebarMiniState(window.innerWidth < 1250);
        }
    }

    const isMobileLandscape = window.innerWidth > window.innerHeight && window.innerHeight <= 550 && window.innerWidth <= 1024;
    if (!isMobileLandscape) {
        const leftCol = document.getElementById('left-column');
        if (leftCol && leftCol.classList.contains('video-info-collapsed')) {
            leftCol.classList.remove('video-info-collapsed');
            const expandIcon = document.getElementById('player-expand-icon');
            const expandText = document.getElementById('player-expand-text');
            const expandBtn = document.getElementById('btn-landscape-player-expand');
            if (expandIcon) expandIcon.textContent = 'open_in_full';
            if (expandText) expandText.textContent = 'Xem to';
            if (expandBtn) expandBtn.title = 'Phóng to video (ẩn thông tin)';
        }
    }
}
window.addEventListener('resize', checkResponsiveSidebar);
document.addEventListener('DOMContentLoaded', checkResponsiveSidebar);


let wasMutedBeforeTopTab = false;
let isMutedByTopTab = false;

function muteRoomPlayerForTopTab() {
    if (typeof player !== 'undefined' && player && typeof player.mute === 'function' && typeof player.isMuted === 'function') {
        try {
            if (!isMutedByTopTab) {
                wasMutedBeforeTopTab = player.isMuted();
                if (!wasMutedBeforeTopTab) {
                    player.mute();
                    isMutedByTopTab = true;
                    if (typeof showToastNotification === 'function') {
                        showToastNotification('🔇 Đã tắt tiếng nhạc phòng. Quay lại Trang chủ để bật lại tiếng!');
                    }
                }
            }
        } catch (e) {}
    }
}

function restoreRoomPlayerFromTopTab() {
    if (isMutedByTopTab) {
        if (typeof player !== 'undefined' && player && typeof player.unMute === 'function') {
            try {
                if (!wasMutedBeforeTopTab) {
                    player.unMute();
                }
            } catch (e) {}
        }
        isMutedByTopTab = false;
    }
}

function showTab(tab) {
    // Tài khoản Member được truy cập Trang chủ & Tin nhắn; các tab khác cần Premium hoặc Admin
    if (tab !== 'home' && tab !== 'messenger' && typeof isCurrentUserPremium === 'function' && !isCurrentUserPremium()) {
        if (typeof openPremiumModal === 'function') openPremiumModal(true);
        if (typeof showToastNotification === 'function') {
            showToastNotification('👑 Tài khoản Member chỉ truy cập được Trang chủ! Hãy nâng cấp Premium để mở khóa toàn bộ tính năng.');
        }
        return;
    }

    document.querySelectorAll('.sidebar-item').forEach(el => {
        el.classList.remove('active');
        el.removeAttribute('aria-current');
    });
    const activeTab = document.querySelector(`.sidebar-item[data-tab="${tab}"]`);
    if (activeTab) {
        activeTab.classList.add('active');
        activeTab.setAttribute('aria-current', 'page');
    }

    if (document.body.classList.contains('virtual3d-mode-active') && typeof window.closeVirtual3DWorld === 'function') {
        window.closeVirtual3DWorld();
    }

    document.getElementById('left-column').classList.remove('not-home');
    document.getElementById('left-column').classList.remove('hidden');
    document.getElementById('history-column').classList.add('hidden');
    document.getElementById('top-column').classList.add('hidden');
    const fbCol = document.getElementById('feedback-column');
    if (fbCol) fbCol.classList.add('hidden');
    const quizAdminCol = document.getElementById('quiz-admin-column');
    if (quizAdminCol) quizAdminCol.classList.add('hidden');
    const premAdminCol = document.getElementById('premium-admin-column');
    if (premAdminCol) premAdminCol.classList.add('hidden');
    const msgCol = document.getElementById('messenger-column');
    if (msgCol) msgCol.classList.add('hidden');
    const rightCol = document.querySelector('.right-column');
    if (rightCol) rightCol.classList.remove('hidden');

    if (tab === 'home') {
        miniPlayer.style.transform = '';
        if (typeof isAutoPipEnabled !== 'undefined' && isAutoPipEnabled) {
            const videoTab = document.getElementById('workspace-video-tab');
            if (videoTab && videoTab.getAttribute('aria-selected') === 'true') {
                toggleMiniPlayer(false);
            }
        }
        restoreRoomPlayerFromTopTab();
        setTimeout(() => { if (window.LiquidGlass) window.LiquidGlass.refresh(); }, 80);
    } else {
        document.getElementById('left-column').classList.add('not-home');
        if (typeof isAutoPipEnabled !== 'undefined' && isAutoPipEnabled) {
            toggleMiniPlayer(true);
        }
        requestAnimationFrame(() => {
            requestAnimationFrame(() => {
                applyMiniPlayerSavedPos();
            });
        });
        if (tab === 'messenger') {
            if (msgCol) msgCol.classList.remove('hidden');
            if (rightCol) rightCol.classList.add('hidden');
            restoreRoomPlayerFromTopTab();
            openMessengerTab();
        } else if (tab === 'history') {
            document.getElementById('history-column').classList.remove('hidden');
            restoreRoomPlayerFromTopTab();
            loadHistory();
        } else if (tab === 'top') {
            document.getElementById('top-column').classList.remove('hidden');
            loadTopNhac();
            muteRoomPlayerForTopTab();
        } else if (tab === 'feedback') {
            if (fbCol) fbCol.classList.remove('hidden');
            restoreRoomPlayerFromTopTab();
            loadFeedbackHistory();
        } else if (tab === 'quiz-admin') {
            if (myRole !== 'admin') {
                if (typeof showToastNotification === 'function') {
                    showToastNotification('🛡️ Chỉ Quản trị viên (Admin) mới có quyền truy cập Kho Đoán Hình!');
                }
                showTab('home');
                return;
            }
            if (quizAdminCol) quizAdminCol.classList.remove('hidden');
            restoreRoomPlayerFromTopTab();
            openQuizAdminTab();
        } else if (tab === 'premium-admin') {
            if (myRole !== 'admin') {
                if (typeof showToastNotification === 'function') {
                    showToastNotification('🛡️ Chỉ Quản trị viên (Admin) mới có quyền truy cập Bảng Quản Lý VIP!');
                }
                showTab('home');
                return;
            }
            if (premAdminCol) premAdminCol.classList.remove('hidden');
            restoreRoomPlayerFromTopTab();
            if (typeof loadPremiumAdminData === 'function') loadPremiumAdminData();
        }
    }
}

async function loadHistory() {
    const list = document.getElementById('history-list');
    list.innerHTML = '<div style="color:var(--text-muted); padding:12px; text-align:center;">Đang tải lịch sử phát...</div>';

    try {
        const supabaseClient = supabase.createClient('https://wnioetdrphkdylkoybsu.supabase.co', 'sb_publishable_p0VSduH3epzQVUdvAf2kPQ_aoWk_l1T');
        const { data, error } = await supabaseClient
            .from('music_history')
            .select('*')
            .order('played_at', { ascending: false })
            .limit(50);

        if (error) throw error;

        if (!data || data.length === 0) {
            list.innerHTML = '<div style="color:var(--text-muted); padding:12px; text-align:center;">Chưa có lịch sử phát nào.</div>';
            return;
        }

        const visibleRows = [];
        for (let i = 0; i < data.length; i++) {
            const row = data[i];
            if (row.video_id === '__CMD_CLEAR__' || row.title === '__CMD_CLEAR__') break;
            visibleRows.push(row);
        }

        if (visibleRows.length === 0) {
            list.innerHTML = '<div style="color:var(--text-muted); padding:12px; text-align:center;">Lịch sử phát đã được làm sạch.</div>';
            return;
        }

        let groupedData = [];
        for (let i = 0; i < visibleRows.length; i++) {
            const current = visibleRows[i];
            if (groupedData.length > 0 && groupedData[groupedData.length - 1].video_id === current.video_id) {
                groupedData[groupedData.length - 1].count = (groupedData[groupedData.length - 1].count || 1) + 1;
            } else {
                current.count = 1;
                groupedData.push(current);
            }
        }

        const fallbackSvg = "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='60' height='40' viewBox='0 0 60 40' fill='%23181824'><rect width='60' height='40' fill='%23181824'/><text x='50%' y='55%' dominant-baseline='middle' text-anchor='middle' fill='%23555' font-size='16'>🎵</text></svg>";

        list.innerHTML = groupedData.map(song => {
            const d = new Date(song.played_at);
            const timeStr = d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
            const dateStr = d.toLocaleDateString('vi-VN');

            const isStacked = song.count > 1;
            const badgeHtml = isStacked ? `<div class="history-count-badge">x${song.count}</div>` : '';
            const thumbUrl = `https://img.youtube.com/vi/${song.video_id}/mqdefault.jpg`;

            return `
                <div class="history-item">
                    <div class="history-thumb-container">
                        <img src="${thumbUrl}" alt="thumbnail" class="history-thumb-img" onerror="this.onerror=null; this.src='${fallbackSvg}';">
                        ${badgeHtml}
                        <div class="history-play-overlay">
                            <span class="material-symbols-outlined">play_arrow</span>
                        </div>
                    </div>
                    <div class="history-info">
                        <div class="history-title" title="${escapeHtml(song.title)}">${escapeHtml(song.title)}</div>
                        <div class="history-meta">
                            <span>Thêm bởi: <strong class="history-meta-user">${escapeHtml(song.added_by)}</strong></span>
                            <span>•</span>
                            <span>${timeStr} ${dateStr}</span>
                        </div>
                    </div>
                    <button class="history-add-btn" onclick="addSongFromHistory('${song.video_id}', this)" title="Thêm vào hàng đợi"></button>
                </div>
            `;
        }).join('');
    } catch (err) {
        console.error(err);
        list.innerHTML = '<div style="color:#ff6b6b; padding:12px; text-align:center;">Lỗi tải dữ liệu lịch sử. Xin thử lại sau!</div>';
    }
}

const PRESET_TOP_TAB_URLS = ['https://open.spotify.com', 'https://www.nhaccuatui.com/'];

function updateTopTabNameInUI() {
    const sidebarLabel = document.getElementById('sidebar-top-label') || document.querySelector('.sidebar-item[data-tab="top"] .sidebar-label');
    const sidebarIcon = document.getElementById('sidebar-top-icon');
    const headerTitle = document.getElementById('top-column-title');

    const tabType = userBgState.top_tab_type || 'default';
    let tabUrl = (userBgState.top_tab_url || '').trim();

    let sidebarName = 'Top nhạc';
    let headerName = 'Top nhạc';
    let iconName = 'local_fire_department';

    if (tabType === 'spotify') {
        sidebarName = 'Spotify';
        headerName = 'Spotify';
        iconName = 'graphic_eq';
    } else if (tabType === 'nct') {
        sidebarName = 'NhạcCủaTui';
        headerName = 'NhạcCủaTui (NCT)';
        iconName = 'music_note';
    } else if (tabType === 'custom' && tabUrl) {
        try {
            const host = new URL(tabUrl).hostname.replace(/^www\./, '');
            sidebarName = host.charAt(0).toUpperCase() + host.slice(1);
            headerName = sidebarName;
            iconName = 'language';
        } catch(e) {
            sidebarName = 'Trang web';
            headerName = 'Trang web ngoài';
            iconName = 'language';
        }
    }

    if (sidebarLabel) sidebarLabel.textContent = sidebarName;
    if (sidebarIcon) sidebarIcon.textContent = iconName;
    if (headerTitle) headerTitle.textContent = headerName;
}

async function loadTopNhac(forceReload = false) {
    const list = document.getElementById('top-list');
    const headerActions = document.getElementById('top-column-actions');
    if (!list) return;

    updateTopTabNameInUI();

    const tabType = userBgState.top_tab_type || 'default';
    let tabUrl = (userBgState.top_tab_url || '').trim();

    if (tabType === 'spotify' && !tabUrl) {
        tabUrl = 'https://open.spotify.com';
    } else if (tabType === 'nct' && !tabUrl) {
        tabUrl = 'https://www.nhaccuatui.com/';
    }

    if (headerActions) {
        if (tabType !== 'default' && tabUrl) {
            headerActions.innerHTML = `
                <a href="${escapeHtml(tabUrl)}" target="_blank" rel="noopener noreferrer" style="display:inline-flex; align-items:center; gap:6px; padding:6px 14px; border-radius:18px; background:rgba(255,255,255,0.08); border:1px solid rgba(176, 224, 250,0.2); color:var(--accent); font-size:13px; font-weight:600; text-decoration:none; transition:all 0.2s;" title="Mở trang web ở cửa sổ mới">
                    <span class="material-symbols-outlined" style="font-size:16px;">open_in_new</span>
                    <span>Mở tab mới</span>
                </a>
            `;
        } else {
            headerActions.innerHTML = '';
        }
    }

    if (tabType !== 'default' && tabUrl) {
        const existingIframe = list.querySelector('iframe');
        if (!forceReload && existingIframe && existingIframe.getAttribute('data-url') === tabUrl) {
            return;
        }

        list.innerHTML = `
            <div class="top-iframe-wrapper">
                <iframe data-url="${escapeHtml(tabUrl)}" src="${escapeHtml(tabUrl)}" title="Top Nhạc Web" style="width:100%; height:100%; border:none;" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"></iframe>
            </div>
        `;
    } else {
        const hasList = list.querySelector('.history-item');
        if (!forceReload && hasList && tabType === 'default') {
            return;
        }
        loadTopNhacList();
    }
}

async function loadTopNhacList() {
    const list = document.getElementById('top-list');
    if (!list) return;
    list.innerHTML = '<div style="color:var(--text-muted); padding:12px; text-align:center;">Đang tải Top nhạc...</div>';

    try {
        const supabaseClient = supabase.createClient('https://ktqdzlhvdkerjajffgfi.supabase.co', 'sb_publishable_1wm-eXETyu07vl61sY4mBQ_xwYZVOCj');
        const { data, error } = await supabaseClient
            .from('songs')
            .select('*')
            .order('Tên', { ascending: true })
            .limit(50);

        if (error) throw error;

        if (!data || data.length === 0) {
            list.innerHTML = '<div style="color:var(--text-muted); padding:12px; text-align:center;">Chưa có bài hát nào trong Top.</div>';
            return;
        }

        const fallbackSvg = "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='60' height='40' viewBox='0 0 60 40' fill='%23181824'><rect width='60' height='40' fill='%23181824'/><text x='50%' y='55%' dominant-baseline='middle' text-anchor='middle' fill='%23555' font-size='16'>🎵</text></svg>";

        list.innerHTML = data.map((song, index) => {
            let avatarUrl = song.avatar;
            if (!avatarUrl || avatarUrl.includes('placeholder.com')) {
                avatarUrl = fallbackSvg;
            }

            const title = song['Tên'] || '';
            const artist = song['Ca sĩ'] || '';
            const query = (title + ' ' + artist).trim();

            return `
                <div class="history-item">
                    <div class="history-thumb-container">
                        <img src="${escapeHtml(avatarUrl)}" alt="thumbnail" class="history-thumb-img" onerror="this.onerror=null; this.src='${fallbackSvg}';">
                        <div class="history-play-overlay">
                            <span class="material-symbols-outlined">play_arrow</span>
                        </div>
                    </div>
                    <div class="history-info">
                        <div class="history-title" title="${escapeHtml(title)}">
                            ${escapeHtml(title)} ${artist ? `<span class="history-artist">- ${escapeHtml(artist)}</span>` : ''}
                        </div>
                        <div class="history-meta">
                            <span>Đóng góp: <strong class="history-meta-user">${escapeHtml(song.add_by || 'Cộng đồng')}</strong></span>
                        </div>
                    </div>
                    <button class="history-add-btn" onclick="addSongFromHistory('${escapeHtml(query)}', this)" title="Thêm vào hàng đợi"></button>
                </div>
            `;
        }).join('');
    } catch (err) {
        console.error(err);
        list.innerHTML = '<div style="color:#ff6b6b; padding:12px; text-align:center;">Lỗi tải Top nhạc. Xin thử lại sau!</div>';
    }
}

const SUPABASE_FEEDBACK_URL = 'https://wnioetdrphkdylkoybsu.supabase.co';
const SUPABASE_FEEDBACK_KEY = 'sb_publishable_p0VSduH3epzQVUdvAf2kPQ_aoWk_l1T';

let currentFeedbackType = 'gop_y';

function updateFbCharCount(textarea) {
    const counter = document.getElementById('fb-char-counter');
    if (counter && textarea) {
        counter.textContent = `${textarea.value.length}/500`;
    }
}

function selectFeedbackType(type) {
    currentFeedbackType = type;
    document.querySelectorAll('.fb-segment-btn').forEach(btn => {
        if (btn.getAttribute('data-type') === type) {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });

    const txt = document.getElementById('feedback-content-input');
    if (txt) {
        if (type === 'bao_loi') {
            txt.classList.add('type-bao_loi');
        } else {
            txt.classList.remove('type-bao_loi');
        }
    }
}

async function submitFeedback() {
    const contentEl = document.getElementById('feedback-content-input');
    const btn = document.getElementById('btn-submit-feedback');
    if (!contentEl || !btn) return;

    const content = (contentEl.value || '').trim();
    const type = currentFeedbackType || 'gop_y';

    if (!content) {
        showToastNotification('⚠️ Vui lòng nhập nội dung phản hồi!');
        return;
    }

    const username = myUsername || 'Ẩn danh';
    btn.disabled = true;
    const origHtml = btn.innerHTML;
    btn.innerHTML = '<span class="material-symbols-outlined" style="font-size:16px; animation: spin 1s linear infinite;">sync</span> Gửi...';

    try {
        const supabaseClient = supabase.createClient(SUPABASE_FEEDBACK_URL, SUPABASE_FEEDBACK_KEY);
        const { data, error } = await supabaseClient
            .from('web_feedback')
            .insert([{
                username: username,
                type: type,
                content: content,
                created_at: new Date().toISOString()
            }]);

        if (error) {
            console.warn('Supabase direct insert error, fallback via socket:', error.message);
            socket.emit('submitFeedback', { username, type, content });
        }

        showToastNotification('🎉 Cảm ơn bạn! Ý kiến đóng góp đã được ghi nhận.');
        contentEl.value = '';
        updateFbCharCount(contentEl);
        setTimeout(() => loadFeedbackHistory(), 300);
    } catch (err) {
        console.error('Error submitting feedback:', err);
        socket.emit('submitFeedback', { username, type, content });
        showToastNotification('🎉 Cảm ơn bạn! Ý kiến đóng góp đã được ghi nhận.');
        contentEl.value = '';
        updateFbCharCount(contentEl);
        setTimeout(() => loadFeedbackHistory(), 300);
    } finally {
        btn.disabled = false;
        btn.innerHTML = origHtml;
    }
}

function assignFeedbackCodes(items) {
    if (!items || !items.length) return items;

    const dayCounts = {};

    // Sort chronologically ascending (oldest first) to compute correct daily indices
    const sorted = [...items].sort((a, b) => new Date(a.created_at || 0) - new Date(b.created_at || 0));

    sorted.forEach(item => {
        const d = new Date(item.created_at || Date.now());
        const dayStr = String(d.getDate()).padStart(2, '0');
        const monthStr = String(d.getMonth() + 1).padStart(2, '0');
        const yearStr = String(d.getFullYear()).slice(-2);
        const dateKey = `${dayStr}${monthStr}${yearStr}`;

        if (!dayCounts[dateKey]) {
            dayCounts[dateKey] = 0;
        }
        dayCounts[dateKey]++;

        const seqStr = String(dayCounts[dateKey]).padStart(2, '0');
        item.displayCode = `#${dateKey}${seqStr}`;
    });

    return items;
}

async function loadFeedbackHistory() {
    const list = document.getElementById('feedback-list');
    const countBadge = document.getElementById('fb-count-badge');
    if (!list) return;

    // Skeleton loading state
    list.innerHTML = `
        <div class="fb-skeleton-card">
            <div class="fb-skeleton-line" style="width: 35%;"></div>
            <div class="fb-skeleton-line" style="width: 80%;"></div>
            <div class="fb-skeleton-line" style="width: 60%;"></div>
        </div>
        <div class="fb-skeleton-card">
            <div class="fb-skeleton-line" style="width: 45%;"></div>
            <div class="fb-skeleton-line" style="width: 75%;"></div>
        </div>`;

    try {
        const supabaseClient = supabase.createClient(SUPABASE_FEEDBACK_URL, SUPABASE_FEEDBACK_KEY);
        const { data, error } = await supabaseClient
            .from('web_feedback')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(100);

        if (error) throw error;

        if (countBadge) {
            countBadge.textContent = (data || []).length;
        }

        if (!data || data.length === 0) {
            list.innerHTML = `
                <div class="fb-state-card">
                    <span class="material-symbols-outlined fb-state-icon">rate_review</span>
                    <h4 class="fb-state-title">Chưa có đóng góp nào</h4>
                    <p class="fb-state-desc">Hãy là người đầu tiên chia sẻ ý kiến hoặc báo lỗi để hoàn thiện ứng dụng!</p>
                </div>`;
            return;
        }

        assignFeedbackCodes(data);

        list.innerHTML = data.map(item => {
            const d = new Date(item.created_at || Date.now());
            const timeStr = d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
            const dateStr = d.toLocaleDateString('vi-VN');
            const isBug = item.type === 'bao_loi';
            const badgeClass = isBug ? 'type-bao_loi' : 'type-gop_y';
            const badgeIcon = isBug ? 'bug_report' : 'lightbulb';
            const badgeText = isBug ? 'Báo lỗi' : 'Góp ý';

            const initial = (item.username || '?').charAt(0).toUpperCase();
            const avatarBg = stringToColor(item.username || '');

            return `
                <div class="fb-feed-card ${badgeClass}">
                    <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; flex-wrap: wrap; gap: 8px;">
                        <div style="display: flex; align-items: center; gap: 10px;">
                            <div class="fb-avatar" style="background: ${escapeHtml(avatarBg)};">${escapeHtml(initial)}</div>
                            <div>
                                <div style="display: flex; align-items: center; gap: 8px;">
                                    <span class="fb-username">${escapeHtml(item.username || 'Ẩn danh')}</span>
                                    <span class="fb-code-badge">${escapeHtml(item.displayCode || '')}</span>
                                </div>
                                <div class="fb-timestamp">${timeStr} · ${dateStr}</div>
                            </div>
                        </div>
                        <span class="fb-type-pill ${badgeClass}">
                            <span class="material-symbols-outlined" style="font-size: 14px;">${badgeIcon}</span>
                            ${badgeText}
                        </span>
                    </div>
                    <div class="fb-content-text">${escapeHtml(item.content || '')}</div>
                </div>
            `;
        }).join('');

    } catch (err) {
        console.error(err);
        list.innerHTML = `
            <div class="fb-state-card" style="border-color: rgba(135, 206, 250, 0.3);">
                <span class="material-symbols-outlined fb-state-icon" style="color: var(--accent);">wifi_off</span>
                <h4 class="fb-state-title">Không thể tải dữ liệu</h4>
                <p class="fb-state-desc" style="margin-bottom: 16px;">Đã xảy ra sự cố khi kết nối tới máy chủ lưu trữ.</p>
                <button class="fb-refresh-btn" style="margin: 0 auto;" onclick="loadFeedbackHistory()">
                    <span class="material-symbols-outlined" style="font-size: 16px;">refresh</span> Thử lại
                </button>
            </div>`;
    }
}

function addSongFromHistory(videoId, btn) {
    btn.style.backgroundImage = 'none';
    btn.innerHTML = '<span class="material-symbols-outlined" style="font-size:18px; color: #fff; animation: spin 1s linear infinite;">sync</span>';
    btn.disabled = true;

    socket.emit('addSong', videoId, (res) => {
        if (res && res.success) {
            btn.innerHTML = '<span class="material-symbols-outlined" style="font-size:20px; color: #51cf66;">check</span>';
        } else {
            btn.innerHTML = '<span class="material-symbols-outlined" style="font-size:20px; color: #ff6b6b;">close</span>';
            showToastNotification('⚠️ ' + (res && res.message ? res.message : "Không tìm thấy bài hát hoặc có lỗi xảy ra!"));
        }
        setTimeout(() => {
            btn.innerHTML = '';
            btn.disabled = false;
            btn.style.backgroundImage = '';
        }, 2000);
    });
}

let myNameColor = localStorage.getItem('musiclive_namecolor') || '#3ea6ff';
let isLoopMode = false;
let selectedAdminType = null;

// ==========================================
// SUPABASE AUTH & USER PROFILE MANAGEMENT
// ==========================================
const SUPABASE_PROJECT_URL = 'https://wnioetdrphkdylkoybsu.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_p0VSduH3epzQVUdvAf2kPQ_aoWk_l1T';
let supabaseAuth = null;

function getSupabaseAuth() {
    if (!supabaseAuth && typeof supabase !== 'undefined' && supabase.createClient) {
        try {
            supabaseAuth = supabase.createClient(SUPABASE_PROJECT_URL, SUPABASE_ANON_KEY, {
                auth: {
                    persistSession: true,
                    autoRefreshToken: true,
                    detectSessionInUrl: true
                }
            });
        } catch (e) {
            console.warn('Error creating supabase client:', e);
        }
    }
    return supabaseAuth;
}

let pendingVerification = {
    email: '',
    password: '',
    username: '',
    color: '#3ea6ff'
};
let otpResendCountdown = 0;
let otpResendInterval = null;

function switchAuthTab(tab) {
    const tabLogin = document.getElementById('tab-login');
    const tabSignup = document.getElementById('tab-signup');
    const formLogin = document.getElementById('form-login');
    const formSignup = document.getElementById('form-signup');
    const formVerifyOtp = document.getElementById('form-verify-otp');
    const btnGoogleLogin = document.getElementById('btn-google-login');
    const authDividerWrap = document.getElementById('auth-divider-wrap');
    const authTabsBar = document.getElementById('auth-tabs-bar');
    const loginPrompt = document.getElementById('login-prompt');
    const statusEl = document.getElementById('auth-status-msg');

    if (statusEl) {
        statusEl.className = 'auth-status-msg hidden';
        statusEl.innerText = '';
    }

    if (tab === 'verify-otp') {
        if (formLogin) formLogin.classList.add('hidden');
        if (formSignup) formSignup.classList.add('hidden');
        if (formVerifyOtp) formVerifyOtp.classList.remove('hidden');
        if (btnGoogleLogin) btnGoogleLogin.classList.add('hidden');
        if (authDividerWrap) authDividerWrap.classList.add('hidden');
        if (authTabsBar) authTabsBar.classList.add('hidden');
        if (loginPrompt) loginPrompt.classList.add('hidden');
        const firstOtp = document.querySelector('.otp-box');
        if (firstOtp) setTimeout(() => firstOtp.focus(), 150);
        return;
    }

    // Restore standard view for login / signup
    if (btnGoogleLogin) btnGoogleLogin.classList.remove('hidden');
    if (authDividerWrap) authDividerWrap.classList.remove('hidden');
    if (authTabsBar) authTabsBar.classList.remove('hidden');
    if (loginPrompt) loginPrompt.classList.remove('hidden');
    if (formVerifyOtp) formVerifyOtp.classList.add('hidden');

    if (tab === 'login') {
        if (tabLogin) tabLogin.classList.add('active');
        if (tabSignup) tabSignup.classList.remove('active');
        if (formLogin) formLogin.classList.remove('hidden');
        if (formSignup) formSignup.classList.add('hidden');
    } else {
        if (tabSignup) tabSignup.classList.add('active');
        if (tabLogin) tabLogin.classList.remove('active');
        if (formSignup) formSignup.classList.remove('hidden');
        if (formLogin) formLogin.classList.add('hidden');
    }
}

function setAuthStatus(message, type = 'info') {
    const el = document.getElementById('auth-status-msg');
    if (!el) return;
    if (!message) {
        el.className = 'auth-status-msg hidden';
        el.innerText = '';
        return;
    }
    el.className = `auth-status-msg ${type}`;
    el.innerText = message;
}

function showOtpVerificationScreen(email) {
    const targetEmailEl = document.getElementById('otp-target-email');
    if (targetEmailEl) targetEmailEl.textContent = email;

    // Clear all OTP boxes
    document.querySelectorAll('.otp-box').forEach(b => b.value = '');

    switchAuthTab('verify-otp');
    startOtpResendCountdown(60);
    setAuthStatus('Mã xác thực đã được gửi tới email của bạn. Vui lòng kiểm tra hộp thư (cả mục Thư rác/Spam)!', 'info');
}

function startOtpResendCountdown(seconds = 60) {
    clearInterval(otpResendInterval);
    otpResendCountdown = seconds;
    const btn = document.getElementById('btn-resend-otp');
    const timerEl = document.getElementById('otp-resend-timer');

    if (btn) {
        btn.disabled = true;
        btn.style.opacity = '0.6';
        btn.style.cursor = 'not-allowed';
    }
    if (timerEl) {
        timerEl.style.display = 'inline';
        timerEl.textContent = `(${otpResendCountdown}s)`;
    }

    otpResendInterval = setInterval(() => {
        otpResendCountdown--;
        if (otpResendCountdown <= 0) {
            clearInterval(otpResendInterval);
            if (btn) {
                btn.disabled = false;
                btn.style.opacity = '1';
                btn.style.cursor = 'pointer';
            }
            if (timerEl) timerEl.style.display = 'none';
        } else {
            if (timerEl) timerEl.textContent = `(${otpResendCountdown}s)`;
        }
    }, 1000);
}

async function handleResendOtp() {
    if (otpResendCountdown > 0) return;
    const email = pendingVerification.email;
    if (!email) {
        setAuthStatus('Không tìm thấy email cần gửi lại mã. Vui lòng đăng ký lại!', 'error');
        return;
    }
    const btn = document.getElementById('btn-resend-otp');
    if (btn) btn.innerText = 'Đang gửi lại...';

    try {
        const sp = getSupabaseAuth();
        if (!sp) throw new Error('Supabase client chưa tải xong');
        const { error } = await sp.auth.resend({
            type: 'signup',
            email: email,
            options: {
                emailRedirectTo: window.location.origin + window.location.pathname
            }
        });
        if (error) {
            const errMsg = (error.message || '').toLowerCase();
            if (errMsg.includes('504') || errMsg.includes('gateway timeout') || error.status === 504) {
                setAuthStatus('Lỗi 504 Gateway Timeout: Supabase không gửi được email (do hết hạn mức hoặc lỗi SMTP).', 'error');
            } else {
                setAuthStatus(error.message || 'Không thể gửi lại mã, vui lòng thử lại sau', 'error');
            }
        } else {
            setAuthStatus('Đã gửi lại mã xác minh mới tới ' + email + '!', 'success');
            startOtpResendCountdown(60);
        }
    } catch (e) {
        const errMsg = (e?.message || '').toLowerCase();
        if (errMsg.includes('504') || errMsg.includes('gateway timeout') || e?.status === 504) {
            setAuthStatus('Lỗi 504 Gateway Timeout: Supabase không gửi được email (do hết hạn mức hoặc lỗi SMTP).', 'error');
        } else {
            setAuthStatus(e.message || 'Lỗi gửi lại mã', 'error');
        }
    } finally {
        if (btn) btn.innerText = 'Gửi lại mã';
    }
}

async function handleVerifyOtp() {
    const boxes = Array.from(document.querySelectorAll('.otp-box'));
    const token = boxes.map(b => b.value.trim()).join('');
    const email = pendingVerification.email;

    if (!email) {
        setAuthStatus('Không tìm thấy thông tin email. Vui lòng đăng ký lại!', 'error');
        return;
    }
    if (token.length < 6) {
        setAuthStatus('Vui lòng nhập đầy đủ các chữ số mã xác minh!', 'error');
        const firstEmpty = boxes.find(b => !b.value.trim());
        if (firstEmpty) firstEmpty.focus();
        return;
    }

    const btn = document.getElementById('btn-verify-otp');
    if (btn) {
        btn.disabled = true;
        btn.innerText = 'Đang xác minh...';
    }
    setAuthStatus('', '');

    try {
        const sp = getSupabaseAuth();
        if (!sp) throw new Error('Supabase client chưa tải xong');

        // Try type: 'signup' first
        let res = await sp.auth.verifyOtp({
            email,
            token,
            type: 'signup'
        });

        // Fallback to type: 'email' if 'signup' failed
        if (res.error) {
            const res2 = await sp.auth.verifyOtp({
                email,
                token,
                type: 'email'
            });
            if (!res2.error) {
                res = res2;
            }
        }

        if (res.error) {
            setAuthStatus('Mã xác thực không đúng hoặc đã hết hạn. Vui lòng kiểm tra lại hoặc bấm "Gửi lại mã"!', 'error');
            return;
        }

        if (res.data && res.data.user) {
            setAuthStatus('Xác thực email thành công! Đang vào phòng...', 'success');

            // Direct profile upsert to ensure it exists in public.profiles table
            try {
                await sp.from('profiles').upsert([{
                    id: res.data.user.id,
                    email: res.data.user.email,
                    username: pendingVerification.username || res.data.user.user_metadata?.username || res.data.user.email.split('@')[0],
                    name_color: pendingVerification.color || res.data.user.user_metadata?.name_color || '#3ea6ff',
                    role: 'member',
                    updated_at: new Date().toISOString()
                }]);
            } catch (pErr) {
                console.warn('Profiles upsert warning after OTP verify:', pErr);
            }

            await handleAuthSuccess(res.data.user, {
                username: pendingVerification.username || res.data.user.email.split('@')[0],
                name_color: pendingVerification.color || '#3ea6ff',
                role: 'member'
            });
            openQuickLockSetupModal(true);
        }
    } catch (err) {
        console.error('Verify OTP error:', err);
        setAuthStatus(err.message || 'Xác thực OTP thất bại', 'error');
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.innerText = 'Xác Minh Mã OTP';
        }
    }
}

function setupOtpInputHandlers() {
    const boxes = Array.from(document.querySelectorAll('.otp-box'));
    boxes.forEach((box, idx) => {
        box.addEventListener('input', (e) => {
            const val = e.target.value.replace(/\D/g, '');
            e.target.value = val ? val[val.length - 1] : '';
            if (val && idx < boxes.length - 1) {
                boxes[idx + 1].focus();
            }
            // Auto-submit if all boxes are filled (either 6 or 8 digits)
            const fullCode = boxes.map(b => b.value.trim()).join('');
            if (fullCode.length === boxes.length) {
                handleVerifyOtp();
            }
        });

        box.addEventListener('keydown', (e) => {
            if (e.key === 'Backspace') {
                if (!e.target.value && idx > 0) {
                    boxes[idx - 1].focus();
                    boxes[idx - 1].value = '';
                    e.preventDefault();
                }
            } else if (e.key === 'ArrowLeft' && idx > 0) {
                boxes[idx - 1].focus();
            } else if (e.key === 'ArrowRight' && idx < boxes.length - 1) {
                boxes[idx + 1].focus();
            } else if (e.key === 'Enter') {
                handleVerifyOtp();
            }
        });

        box.addEventListener('paste', (e) => {
            e.preventDefault();
            const pasted = (e.clipboardData || window.clipboardData).getData('text');
            const digits = (pasted || '').trim().replace(/\D/g, '').slice(0, boxes.length);
            if (digits) {
                digits.split('').forEach((d, i) => {
                    if (boxes[i]) boxes[i].value = d;
                });
                const nextIdx = Math.min(digits.length, boxes.length - 1);
                boxes[nextIdx].focus();
                if (digits.length >= 6) {
                    handleVerifyOtp();
                }
            }
        });

        box.addEventListener('focus', () => {
            box.select();
        });
    });
}

async function loginWithGoogle() {
    const sp = getSupabaseAuth();
    if (!sp) {
        setAuthStatus('Supabase chưa sẵn sàng, vui lòng tải lại trang!', 'error');
        return;
    }
    setAuthStatus('Đang chuyển hướng tới đăng nhập Google...', 'info');
    try {
        const { error } = await sp.auth.signInWithOAuth({
            provider: 'google',
            options: {
                redirectTo: window.location.origin + window.location.pathname
            }
        });
        if (error) {
            setAuthStatus(error.message, 'error');
        }
    } catch (err) {
        console.error('Google login error:', err);
        setAuthStatus(err.message || 'Lỗi đăng nhập Google', 'error');
    }
}

async function handleEmailLogin() {
    const emailInput = document.getElementById('login-email');
    const passwordInput = document.getElementById('login-password');
    const submitBtn = document.getElementById('btn-submit-login');

    const email = (emailInput?.value || '').trim();
    const password = (passwordInput?.value || '').trim();

    if (!email || !password) {
        setAuthStatus('Vui lòng nhập đầy đủ Email và Mật khẩu!', 'error');
        return;
    }

    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerText = 'Đang đăng nhập...';
    }
    setAuthStatus('', '');

    try {
        const sp = getSupabaseAuth();
        if (!sp) throw new Error('Supabase client chưa tải xong');
        const { data, error } = await sp.auth.signInWithPassword({
            email,
            password
        });
        if (error) {
            const errMsg = (error.message || '').toLowerCase();
            if (errMsg.includes('not confirmed') || errMsg.includes('unconfirmed')) {
                pendingVerification = { email, password, username: '', color: '#3ea6ff' };
                showOtpVerificationScreen(email);
                setAuthStatus('Email của bạn chưa được xác minh. Vui lòng nhập mã 6 số từ email hoặc bấm vào liên kết trong email để kích hoạt tài khoản!', 'info');
                return;
            }
            setAuthStatus(error.message || 'Sai email hoặc mật khẩu', 'error');
            return;
        }

        if (data && data.user) {
            setAuthStatus('Đăng nhập thành công! Đang vào phòng...', 'success');
            await handleAuthSuccess(data.user);
            if (!myQuickLockType) {
                openQuickLockSetupModal(true);
            }
        }
    } catch (err) {
        console.error('Email login error:', err);
        setAuthStatus(err.message || 'Đăng nhập thất bại', 'error');
    } finally {
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.innerText = 'Đăng Nhập';
        }
    }
}

async function handleEmailSignUp() {
    const usernameInput = document.getElementById('signup-username');
    const emailInput = document.getElementById('signup-email');
    const passwordInput = document.getElementById('signup-password');
    const colorInput = document.getElementById('signup-name-color');
    const submitBtn = document.getElementById('btn-submit-signup');

    const username = (usernameInput?.value || '').trim();
    const email = (emailInput?.value || '').trim();
    const password = (passwordInput?.value || '').trim();
    const color = colorInput?.value || '#3ea6ff';

    if (!username || !email || !password) {
        setAuthStatus('Vui lòng điền đầy đủ tất cả các trường!', 'error');
        return;
    }
    if (password.length < 6) {
        setAuthStatus('Mật khẩu phải có ít nhất 6 ký tự!', 'error');
        return;
    }

    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerText = 'Đang đăng ký...';
    }
    setAuthStatus('', '');

    try {
        const sp = getSupabaseAuth();
        if (!sp) throw new Error('Supabase client chưa tải xong');
        const { data, error } = await sp.auth.signUp({
            email,
            password,
            options: {
                data: {
                    username: username,
                    name_color: color,
                    role: 'member'
                },
                emailRedirectTo: window.location.origin + window.location.pathname
            }
        });

        if (error) {
            const errMsg = (error.message || '').toLowerCase();
            if (errMsg.includes('504') || errMsg.includes('gateway timeout') || error.status === 504) {
                setAuthStatus('Lỗi 504 Gateway Timeout: Supabase bị nghẽn gửi mail (hết hạn mức miễn phí 3 mail/giờ hoặc lỗi SMTP). Vui lòng cấu hình Custom SMTP hoặc tạm tắt "Confirm email" trong Supabase!', 'error');
                return;
            }
            setAuthStatus(error.message || 'Đăng ký thất bại', 'error');
            return;
        }

        if (data && data.user) {
            pendingVerification = { email, password, username, color };

            if (data.session) {
                // Email confirmation is turned off in Supabase
                try {
                    await sp.from('profiles').upsert([{
                        id: data.user.id,
                        email: data.user.email,
                        username: username,
                        name_color: color,
                        role: 'member',
                        updated_at: new Date().toISOString()
                    }]);
                } catch (pErr) {
                    console.warn('Profiles upsert warning:', pErr);
                }

                setAuthStatus('Đăng ký thành công! Đang vào phòng...', 'success');
                await handleAuthSuccess(data.user, { username, name_color: color, role: 'member' });
                openQuickLockSetupModal(true);
            } else {
                // Email confirmation is turned ON in Supabase -> Show OTP verification screen!
                showOtpVerificationScreen(email);
            }
        }
    } catch (err) {
        console.error('Email signup error:', err);
        const errMsg = (err?.message || '').toLowerCase();
        if (errMsg.includes('504') || errMsg.includes('gateway timeout') || err?.status === 504) {
            setAuthStatus('Lỗi 504 Gateway Timeout: Supabase bị nghẽn gửi mail (hết hạn mức miễn phí 3 mail/giờ hoặc lỗi SMTP). Vui lòng cấu hình Custom SMTP hoặc tạm tắt "Confirm email" trong Supabase!', 'error');
            return;
        }
        setAuthStatus(err.message || 'Đăng ký thất bại', 'error');
    } finally {
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.innerText = 'Đăng Ký Tài Khoản';
        }
    }
}

async function handleAuthSuccess(user, fallbackProfile = null) {
    if (!user) return;
    currentUserId = user.id;
    localStorage.setItem('musiclive_user_id', currentUserId);

    const sp = getSupabaseAuth();
    let profile = fallbackProfile || null;

    if (sp) {
        try {
            let profRes = await sp
                .from('profiles')
                .select('username, display_name, phone, name_color, role, avatar_url, quick_lock_type, quick_lock_data')
                .eq('id', user.id)
                .maybeSingle();

            if (profRes.error && profRes.error.message && profRes.error.message.includes('quick_lock')) {
                // Table might not have quick_lock columns yet
                profRes = await sp
                    .from('profiles')
                    .select('username, display_name, phone, name_color, role, avatar_url')
                    .eq('id', user.id)
                    .maybeSingle();
            }

            if (profRes.data && !profRes.error) {
                profile = profRes.data;
            } else if (!profile) {
                // First time profile creation fallback (e.g. Google OAuth)
                const rawMeta = user.user_metadata || {};
                const initName = rawMeta.full_name || rawMeta.name || (user.email ? user.email.split('@')[0] : 'Người dùng');
                const initColor = rawMeta.name_color || '#3ea6ff';
                const initRole = (rawMeta.role || 'member').toLowerCase();
                const initAvatar = rawMeta.avatar_url || rawMeta.picture || '';

                const { data: createdProf } = await sp.from('profiles').upsert([{
                    id: user.id,
                    email: user.email,
                    username: initName,
                    display_name: initName,
                    name_color: initColor,
                    role: initRole,
                    avatar_url: initAvatar,
                    updated_at: new Date().toISOString()
                }]).select().maybeSingle();
                if (createdProf) profile = createdProf;
            }
        } catch (e) {
            console.warn('Fetch/create profile error:', e);
        }
    }

    if (profile && profile.quick_lock_type) {
        myQuickLockType = profile.quick_lock_type;
        myQuickLockData = profile.quick_lock_data;
        localStorage.setItem('musiclive_quick_lock_type', myQuickLockType);
        localStorage.setItem('musiclive_quick_lock_data', JSON.stringify(myQuickLockData));
    }

    const rawMeta = user.user_metadata || {};
    const rawUsername = profile?.username || rawMeta.username || (user.email ? user.email.split('@')[0] : 'user');
    const displayName = profile?.display_name 
        || profile?.username 
        || rawMeta.full_name 
        || rawMeta.name 
        || rawUsername;
    const color = profile?.name_color || rawMeta.name_color || '#3ea6ff';
    const role = (profile?.role || rawMeta.role || 'member').toLowerCase();
    const avatar = profile?.avatar_url || rawMeta.avatar_url || rawMeta.picture || '';
    const phone = profile?.phone || '';

    myUsername = displayName;
    myDisplayName = profile?.display_name || displayName;
    myRawUsername = rawUsername;
    myPhone = phone;
    myNameColor = color;
    myRole = role;
    myAvatarUrl = avatar;

    localStorage.setItem('musiclive_username', myUsername);
    localStorage.setItem('musiclive_display_name', myDisplayName);
    localStorage.setItem('musiclive_raw_username', myRawUsername);
    localStorage.setItem('musiclive_phone', myPhone);
    localStorage.setItem('musiclive_avatar_url', myAvatarUrl);
    localStorage.setItem('musiclive_namecolor', myNameColor);
    localStorage.setItem('musiclive_user_role', myRole);

    updateNavbarAvatarUI(myAvatarUrl);
    updateQuickLockStatusUI();

    if (window.location.hash && (window.location.hash.includes('access_token') || window.location.hash.includes('type='))) {
        history.replaceState(null, '', window.location.pathname + window.location.search);
    }

    joinRoom();
    initMessenger();

    // Check if this is a Google-only account without a password
    checkGoogleUserNeedsPassword(user);
}

function checkGoogleUserNeedsPassword(user) {
    if (!user || !user.email) return;

    // Check if user has already been asked and skipped/completed
    const pwSetKey = 'musiclive_pw_set_' + user.id;
    if (localStorage.getItem(pwSetKey) === 'done' || localStorage.getItem(pwSetKey) === 'skipped') return;

    // Detect Google-only account: has 'google' in providers but NOT 'email'
    const providers = user.app_metadata?.providers || [];
    const identities = user.identities || [];
    const hasGoogle = providers.includes('google') || identities.some(i => i.provider === 'google');
    const hasEmail = providers.includes('email') || identities.some(i => i.provider === 'email');

    if (hasGoogle && !hasEmail) {
        // Show the create password modal
        const modal = document.getElementById('create-password-modal');
        const emailLabel = document.getElementById('create-pw-email');
        if (modal) {
            if (emailLabel) emailLabel.textContent = user.email;
            modal.classList.remove('hidden');
            setTimeout(() => { if (window.LiquidGlass) window.LiquidGlass.refresh(); }, 50);
            document.getElementById('create-pw-input')?.focus();
        }
    }
}

function setCreatePwStatus(msg, type) {
    const el = document.getElementById('create-pw-status');
    if (!el) return;
    el.textContent = msg;
    el.className = 'auth-status-msg ' + (type || '');
    el.classList.remove('hidden');
}

async function handleCreatePassword() {
    const pw = document.getElementById('create-pw-input')?.value || '';
    const confirmPw = document.getElementById('create-pw-confirm')?.value || '';
    const btn = document.getElementById('btn-create-password');

    if (pw.length < 6) {
        setCreatePwStatus('Mật khẩu phải có ít nhất 6 ký tự!', 'error');
        return;
    }
    if (pw !== confirmPw) {
        setCreatePwStatus('Mật khẩu nhập lại không khớp!', 'error');
        return;
    }

    const sp = getSupabaseAuth();
    if (!sp) {
        setCreatePwStatus('Supabase chưa sẵn sàng!', 'error');
        return;
    }

    if (btn) btn.disabled = true;
    setCreatePwStatus('Đang tạo mật khẩu...', 'info');

    try {
        const { error } = await sp.auth.updateUser({ password: pw });
        if (error) {
            setCreatePwStatus(error.message || 'Lỗi tạo mật khẩu', 'error');
            if (btn) btn.disabled = false;
            return;
        }

        // Mark as done
        const uid = currentUserId || localStorage.getItem('musiclive_user_id');
        if (uid) localStorage.setItem('musiclive_pw_set_' + uid, 'done');

        setCreatePwStatus('✅ Tạo mật khẩu thành công! Bây giờ bạn có thể đăng nhập bằng email.', 'success');

        setTimeout(() => {
            const modal = document.getElementById('create-password-modal');
            if (modal) modal.classList.add('hidden');
        }, 2000);
    } catch (err) {
        console.error('Create password error:', err);
        setCreatePwStatus(err.message || 'Lỗi không xác định', 'error');
        if (btn) btn.disabled = false;
    }
}

function skipCreatePassword() {
    const uid = currentUserId || localStorage.getItem('musiclive_user_id');
    if (uid) localStorage.setItem('musiclive_pw_set_' + uid, 'skipped');

    const modal = document.getElementById('create-password-modal');
    if (modal) modal.classList.add('hidden');
}

function updateNavbarAvatarUI(avatarUrl) {
    const navAvatar = document.getElementById('navbar-avatar');
    if (!navAvatar) return;
    const cleanUrl = (avatarUrl || '').trim();
    navAvatar.setAttribute('referrerpolicy', 'no-referrer');
    if (cleanUrl) {
        navAvatar.dataset.triedProxy = '';
        navAvatar.onerror = function() {
            if (!this.dataset.triedProxy && !cleanUrl.startsWith('/') && !cleanUrl.startsWith('data:')) {
                this.dataset.triedProxy = '1';
                this.src = `/api/avatar-proxy?url=${encodeURIComponent(cleanUrl)}`;
            } else {
                this.onerror = null;
                this.src = '/assets/images/placeholder.svg';
            }
        };
        navAvatar.src = cleanUrl;
        navAvatar.classList.remove('hidden');
    } else {
        navAvatar.onerror = null;
        navAvatar.src = '/assets/images/placeholder.svg';
        navAvatar.classList.remove('hidden');
    }
}

// ==========================================
// PROFILE & SECURITY SETTINGS MODAL
// ==========================================
function openProfileSettingsModal() {
    const modal = document.getElementById('profile-settings-modal');
    if (!modal) return;

    // Populate Tab 1: Personal Info
    const displayNameInput = document.getElementById('profile-display-name');
    const usernameInput = document.getElementById('profile-username');
    const phoneInput = document.getElementById('profile-phone');
    const emailInput = document.getElementById('profile-email');
    const avatarPreview = document.getElementById('profile-avatar-preview');
    const avatarUrlInput = document.getElementById('profile-avatar-url');
    const colorInput = document.getElementById('profile-name-color');

    if (displayNameInput) displayNameInput.value = myDisplayName || myUsername || '';
    if (usernameInput) usernameInput.value = myRawUsername || '';
    if (phoneInput) phoneInput.value = myPhone || '';
    if (colorInput) colorInput.value = myNameColor || '#3ea6ff';
    if (avatarUrlInput) avatarUrlInput.value = myAvatarUrl || '';
    if (avatarPreview) {
        avatarPreview.setAttribute('referrerpolicy', 'no-referrer');
        const cleanAvatar = (myAvatarUrl || '').trim();
        avatarPreview.dataset.triedProxy = '';
        avatarPreview.onerror = function() {
            if (!this.dataset.triedProxy && cleanAvatar && !cleanAvatar.startsWith('/') && !cleanAvatar.startsWith('data:')) {
                this.dataset.triedProxy = '1';
                this.src = `/api/avatar-proxy?url=${encodeURIComponent(cleanAvatar)}`;
            } else {
                this.onerror = null;
                this.src = '/assets/images/placeholder.svg';
            }
        };
        avatarPreview.src = cleanAvatar || '/assets/images/placeholder.svg';
    }

    // Try fetching fresh email and user metadata from Supabase
    const sp = getSupabaseAuth();
    if (sp) {
        sp.auth.getUser().then(({ data: { user } }) => {
            if (user) {
                if (emailInput) emailInput.value = user.email || '';
                if (!usernameInput.value && user.user_metadata?.username) {
                    usernameInput.value = user.user_metadata.username;
                }
            }
        }).catch(err => console.warn('Get user error:', err));
    }

    // Reset status messages
    setProfileStatus('', '');
    setSecurityStatus('', '');

    // Reset password inputs
    const newPwd = document.getElementById('profile-new-password');
    const confirmPwd = document.getElementById('profile-confirm-password');
    if (newPwd) newPwd.value = '';
    if (confirmPwd) confirmPwd.value = '';

    pendingAvatarFile = null;
    updateQuickLockStatusUI();
    switchProfileTab('personal');
    modal.classList.remove('hidden');
    setTimeout(() => {
        if (window.LiquidGlass) window.LiquidGlass.refresh();
    }, 50);
}

function closeProfileSettingsModal() {
    const modal = document.getElementById('profile-settings-modal');
    if (modal) modal.classList.add('hidden');
    pendingAvatarFile = null;
}

function switchProfileTab(tab) {
    const tabBtnPersonal = document.getElementById('tab-btn-personal');
    const tabBtnSecurity = document.getElementById('tab-btn-security');
    const contentPersonal = document.getElementById('profile-tab-personal');
    const contentSecurity = document.getElementById('profile-tab-security');

    if (tab === 'personal') {
        if (tabBtnPersonal) tabBtnPersonal.classList.add('active');
        if (tabBtnSecurity) tabBtnSecurity.classList.remove('active');
        if (contentPersonal) contentPersonal.classList.remove('hidden');
        if (contentSecurity) contentSecurity.classList.add('hidden');
    } else {
        if (tabBtnSecurity) tabBtnSecurity.classList.add('active');
        if (tabBtnPersonal) tabBtnPersonal.classList.remove('active');
        if (contentSecurity) contentSecurity.classList.remove('hidden');
        if (contentPersonal) contentPersonal.classList.add('hidden');
    }

    setTimeout(() => {
        if (window.LiquidGlass) window.LiquidGlass.refresh();
    }, 50);
}

function setProfileStatus(msg, type = 'info') {
    const el = document.getElementById('profile-status-msg');
    if (!el) return;
    if (!msg) {
        el.className = 'auth-status-msg hidden';
        el.innerText = '';
        return;
    }
    el.className = `auth-status-msg ${type}`;
    el.innerText = msg;
}

function setSecurityStatus(msg, type = 'info') {
    const el = document.getElementById('security-status-msg');
    if (!el) return;
    if (!msg) {
        el.className = 'auth-status-msg hidden';
        el.innerText = '';
        return;
    }
    el.className = `auth-status-msg ${type}`;
    el.innerText = msg;
}

function handleProfileAvatarFileSelect(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;

    pendingAvatarFile = file;
    const reader = new FileReader();
    reader.onload = (event) => {
        const preview = document.getElementById('profile-avatar-preview');
        if (preview) {
            preview.setAttribute('referrerpolicy', 'no-referrer');
            preview.onerror = null;
            preview.src = event.target.result;
        }
    };
    reader.readAsDataURL(file);
}

function updateProfileAvatarUrlPreview(url) {
    const preview = document.getElementById('profile-avatar-preview');
    if (preview) {
        preview.setAttribute('referrerpolicy', 'no-referrer');
        const cleanUrl = (url || '').trim();
        preview.dataset.triedProxy = '';
        preview.onerror = function() {
            if (!this.dataset.triedProxy && cleanUrl && !cleanUrl.startsWith('/') && !cleanUrl.startsWith('data:')) {
                this.dataset.triedProxy = '1';
                this.src = `/api/avatar-proxy?url=${encodeURIComponent(cleanUrl)}`;
            } else {
                this.onerror = null;
                this.src = '/assets/images/placeholder.svg';
            }
        };
        preview.src = cleanUrl || (myAvatarUrl || '/assets/images/placeholder.svg');
    }
}

async function uploadAvatarFileToSupabase(file) {
    if (!file) return '';
    try {
        const compressed = await compressImage(file, 400, 400, 0.9);
        const base64Data = await new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = () => resolve('');
            reader.readAsDataURL(compressed);
        });

        // 1. Lưu trực tiếp lên server (/api/upload-avatar) để không phụ thuộc vào bucket Supabase
        if (base64Data) {
            try {
                const res = await fetch('/api/upload-avatar', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ image: base64Data, userId: currentUserId })
                });
                if (res.ok) {
                    const json = await res.json();
                    if (json && json.avatarUrl) return json.avatarUrl;
                }
            } catch (localErr) {
                console.warn('Lỗi upload avatar server, thử sang Supabase:', localErr);
            }
        }

        // 2. Thử Supabase storage nếu có bucket
        const fileExt = (file.name && file.name.includes('.')) ? (file.name.split('.').pop() || 'jpg') : 'jpg';
        const fileName = `avatar_${currentUserId || 'user'}_${Date.now()}.${fileExt}`;
        const sp = getSupabaseAuth();
        if (sp) {
            const { data, error } = await sp.storage.from('chat_media').upload(fileName, compressed, {
                cacheControl: '3600',
                upsert: true
            });
            if (!error && data) {
                const { data: urlData } = sp.storage.from('chat_media').getPublicUrl(fileName);
                if (urlData && urlData.publicUrl) return urlData.publicUrl;
            }
        }

        // 3. Fallback DataURL
        if (base64Data) return base64Data;
    } catch (err) {
        console.warn('Upload avatar failed:', err);
    }

    return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => resolve('');
        reader.readAsDataURL(file);
    });
}

async function saveUserProfile() {
    const displayNameInput = document.getElementById('profile-display-name');
    const usernameInput = document.getElementById('profile-username');
    const phoneInput = document.getElementById('profile-phone');
    const avatarUrlInput = document.getElementById('profile-avatar-url');
    const colorInput = document.getElementById('profile-name-color');
    const saveBtn = document.getElementById('btn-save-profile');

    const displayName = (displayNameInput?.value || '').trim();
    const username = (usernameInput?.value || '').trim();
    const phone = (phoneInput?.value || '').trim();
    let avatarUrl = (avatarUrlInput?.value || '').trim();
    const nameColor = colorInput?.value || '#3ea6ff';

    if (!displayName) {
        setProfileStatus('Vui lòng nhập tên hiển thị!', 'error');
        return;
    }

    if (saveBtn) {
        saveBtn.disabled = true;
        saveBtn.innerHTML = '<span class="material-symbols-outlined" style="font-size: 18px;">hourglass_top</span> Đang lưu...';
    }
    setProfileStatus('', '');

    try {
        if (pendingAvatarFile) {
            setProfileStatus('Đang tải ảnh đại diện lên...', 'info');
            const uploadedUrl = await uploadAvatarFileToSupabase(pendingAvatarFile);
            if (uploadedUrl) {
                avatarUrl = uploadedUrl;
                if (avatarUrlInput) avatarUrlInput.value = avatarUrl;
            }
        }

        const sp = getSupabaseAuth();
        if (sp && currentUserId) {
            const updatePayload = {
                id: currentUserId,
                username: username || displayName,
                display_name: displayName,
                phone: phone,
                avatar_url: avatarUrl,
                name_color: nameColor,
                updated_at: new Date().toISOString()
            };

            const { error } = await sp.from('profiles').upsert([updatePayload]);
            if (error) {
                if (error.message && (error.message.includes('display_name') || error.message.includes('phone'))) {
                    delete updatePayload.display_name;
                    delete updatePayload.phone;
                    await sp.from('profiles').upsert([updatePayload]);
                } else {
                    throw error;
                }
            }
        }

        // Update local state
        myDisplayName = displayName;
        myRawUsername = username || myRawUsername;
        myUsername = displayName;
        myPhone = phone;
        myAvatarUrl = avatarUrl;
        myNameColor = nameColor;

        localStorage.setItem('musiclive_username', myUsername);
        localStorage.setItem('musiclive_display_name', myDisplayName);
        localStorage.setItem('musiclive_raw_username', myRawUsername);
        localStorage.setItem('musiclive_phone', myPhone);
        localStorage.setItem('musiclive_avatar_url', myAvatarUrl);
        localStorage.setItem('musiclive_namecolor', myNameColor);

        // Update Navbar UI
        const navUser = document.getElementById('navbar-username');
        if (navUser) {
            navUser.textContent = myUsername;
            navUser.style.color = myNameColor;
        }
        updateNavbarAvatarUI(myAvatarUrl);

        // Notify socket server
        if (socket && socket.connected) {
            socket.emit('updateUserProfile', {
                userId: currentUserId,
                displayName: myDisplayName,
                username: myRawUsername,
                phone: myPhone,
                avatarUrl: myAvatarUrl,
                nameColor: myNameColor
            });
        }

        pendingAvatarFile = null;
        setProfileStatus('Đã lưu thông tin cá nhân thành công!', 'success');
        if (typeof showToastNotification === 'function') {
            showToastNotification('🎉 Đã cập nhật thông tin cá nhân thành công!');
        }

        setTimeout(() => {
            closeProfileSettingsModal();
        }, 1200);

    } catch (err) {
        console.error('Save profile error:', err);
        setProfileStatus(err.message || 'Lỗi khi lưu thông tin cá nhân', 'error');
    } finally {
        if (saveBtn) {
            saveBtn.disabled = false;
            saveBtn.innerHTML = '<span class="material-symbols-outlined" style="font-size: 18px;">check</span> Lưu Thông Tin';
        }
    }
}

async function updateUserPassword() {
    const newPwdInput = document.getElementById('profile-new-password');
    const confirmPwdInput = document.getElementById('profile-confirm-password');
    const submitBtn = document.getElementById('btn-update-password');

    const newPassword = (newPwdInput?.value || '').trim();
    const confirmPassword = (confirmPwdInput?.value || '').trim();

    if (!newPassword || !confirmPassword) {
        setSecurityStatus('Vui lòng điền đầy đủ cả 2 ô mật khẩu!', 'error');
        return;
    }
    if (newPassword.length < 6) {
        setSecurityStatus('Mật khẩu mới phải có ít nhất 6 ký tự!', 'error');
        return;
    }
    if (newPassword !== confirmPassword) {
        setSecurityStatus('Mật khẩu xác nhận không khớp, vui lòng kiểm tra lại!', 'error');
        return;
    }

    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<span class="material-symbols-outlined" style="font-size: 18px;">hourglass_top</span> Đang cập nhật...';
    }
    setSecurityStatus('', '');

    try {
        const sp = getSupabaseAuth();
        if (!sp) throw new Error('Supabase client chưa sẵn sàng!');

        const { data, error } = await sp.auth.updateUser({
            password: newPassword
        });

        if (error) {
            setSecurityStatus(error.message || 'Cập nhật mật khẩu thất bại!', 'error');
            return;
        }

        setSecurityStatus('🎉 Đã đổi mật khẩu mới thành công!', 'success');
        if (newPwdInput) newPwdInput.value = '';
        if (confirmPwdInput) confirmPwdInput.value = '';
        if (typeof showToastNotification === 'function') {
            showToastNotification('🔒 Đã đổi mật khẩu thành công!');
        }
    } catch (err) {
        console.error('Update password error:', err);
        setSecurityStatus(err.message || 'Đổi mật khẩu thất bại', 'error');
    } finally {
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.innerHTML = '<span class="material-symbols-outlined" style="font-size: 18px;">save</span> Cập Nhật Mật Khẩu';
        }
    }
}

async function sendPasswordResetEmail() {
    const emailInput = document.getElementById('profile-email');
    const sendBtn = document.getElementById('btn-send-reset-email');
    const email = (emailInput?.value || '').trim();

    if (!email) {
        setSecurityStatus('Không tìm thấy email tài khoản của bạn!', 'error');
        return;
    }

    if (sendBtn) {
        sendBtn.disabled = true;
        sendBtn.innerText = 'Đang gửi email...';
    }
    setSecurityStatus('', '');

    try {
        const sp = getSupabaseAuth();
        if (!sp) throw new Error('Supabase client chưa sẵn sàng!');

        const { error } = await sp.auth.resetPasswordForEmail(email, {
            redirectTo: window.location.origin + window.location.pathname
        });

        if (error) {
            setSecurityStatus(error.message || 'Gửi email đặt lại mật khẩu thất bại', 'error');
            return;
        }

        setSecurityStatus(`Đã gửi liên kết đặt lại mật khẩu tới hộp thư [${email}]. Vui lòng kiểm tra email của bạn!`, 'success');
    } catch (err) {
        console.error('Send reset email error:', err);
        setSecurityStatus(err.message || 'Gửi email thất bại', 'error');
    } finally {
        if (sendBtn) {
            sendBtn.disabled = false;
            sendBtn.innerHTML = '<span class="material-symbols-outlined" style="font-size: 18px;">outgoing_mail</span> Gửi Email Đặt Lại Mật Khẩu';
        }
    }
}

// ==========================================
// QUICK UNLOCK & QUICK LOCK SETUP SYSTEM
// ==========================================

const SECURITY_QUESTION_TEMPLATES = [
    { id: 'dob', text: 'Ngày tháng năm sinh của bạn là gì?' },
    { id: 'nickname', text: 'Tên ở nhà (biệt danh) của bạn là gì?' },
    { id: 'father_name', text: 'Tên của bố bạn là gì?' },
    { id: 'mother_name', text: 'Tên của mẹ bạn là gì?' },
    { id: 'important_date', text: 'Ngày quan trọng nhất cuộc đời của bạn là ngày nào?' },
    { id: 'important_person', text: 'Người quan trọng nhất cuộc đời của bạn là ai?' },
    { id: 'cccd', text: 'Mã số Căn cước công dân (CCCD) của bạn là gì?' }
];

async function hashQuickLockSecret(val) {
    if (val === null || val === undefined) return '';
    const norm = val.toString().trim().toLowerCase().replace(/\s+/g, ' ');
    if (!norm) return '';
    try {
        if (window.crypto && window.crypto.subtle) {
            const msgBuffer = new TextEncoder().encode(norm);
            const hashBuffer = await window.crypto.subtle.digest('SHA-256', msgBuffer);
            const hashArray = Array.from(new Uint8Array(hashBuffer));
            return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
        }
    } catch (e) {
        console.warn('Crypto subtle not available, fallback hashing:', e);
    }
    let hash = 0;
    for (let i = 0; i < norm.length; i++) {
        const char = norm.charCodeAt(i);
        hash = ((hash << 5) - hash) + char;
        hash |= 0;
    }
    return 'fallback_' + Math.abs(hash).toString(16);
}

function setUnlockStatus(msg, type = 'info') {
    const el = document.getElementById('unlock-status-msg');
    if (!el) return;
    if (!msg) {
        el.className = 'auth-status-msg hidden';
        el.innerText = '';
        return;
    }
    el.className = `auth-status-msg ${type}`;
    el.innerText = msg;
}

function setSetupLockStatus(msg, type = 'info') {
    const el = document.getElementById('setup-lock-status-msg');
    if (!el) return;
    if (!msg) {
        el.className = 'auth-status-msg hidden';
        el.innerText = '';
        return;
    }
    el.className = `auth-status-msg ${type}`;
    el.innerText = msg;
}

function updateQuickLockStatusUI() {
    const iconEl = document.getElementById('profile-quick-lock-icon');
    const statusEl = document.getElementById('profile-quick-lock-status');
    if (!iconEl || !statusEl) return;

    if (myQuickLockType === 'pin') {
        iconEl.innerText = 'dialpad';
        statusEl.innerText = 'Đã cài: Mã PIN 6 số';
    } else if (myQuickLockType === 'pattern') {
        iconEl.innerText = 'gesture';
        statusEl.innerText = 'Đã cài: Khóa hình vẽ';
    } else if (myQuickLockType === 'questions') {
        iconEl.innerText = 'quiz';
        statusEl.innerText = 'Đã cài: 3 Câu hỏi bảo mật';
    } else {
        iconEl.innerText = 'shield';
        statusEl.innerText = 'Chưa thiết lập';
    }
}

let selectedQuickLockSetupType = 'pin';
let isFirstTimeLockPrompt = false;

function openQuickLockSetupModal(isFirstTime = false) {
    isFirstTimeLockPrompt = isFirstTime;
    const modal = document.getElementById('quick-lock-setup-modal');
    if (!modal) return;

    const skipBtn = document.getElementById('btn-skip-quick-lock');
    if (skipBtn) {
        skipBtn.innerText = isFirstTime ? 'Bỏ qua' : 'Đóng';
    }

    setSetupLockStatus('', '');

    const initialType = myQuickLockType || 'pin';
    selectQuickLockType(initialType);

    modal.classList.remove('hidden');
    setTimeout(() => {
        if (window.LiquidGlass) window.LiquidGlass.refresh();
    }, 50);
}

function closeQuickLockSetupModal(isSkip = false) {
    const modal = document.getElementById('quick-lock-setup-modal');
    if (modal) modal.classList.add('hidden');
}

function selectQuickLockType(type) {
    selectedQuickLockSetupType = type;

    const tabPin = document.getElementById('ql-tab-pin');
    const tabPattern = document.getElementById('ql-tab-pattern');
    const tabQuestions = document.getElementById('ql-tab-questions');
    if (tabPin) tabPin.classList.toggle('active', type === 'pin');
    if (tabPattern) tabPattern.classList.toggle('active', type === 'pattern');
    if (tabQuestions) tabQuestions.classList.toggle('active', type === 'questions');

    const formPin = document.getElementById('setup-form-pin');
    const formPattern = document.getElementById('setup-form-pattern');
    const formQuestions = document.getElementById('setup-form-questions');
    if (formPin) formPin.classList.toggle('hidden', type !== 'pin');
    if (formPattern) formPattern.classList.toggle('hidden', type !== 'pattern');
    if (formQuestions) formQuestions.classList.toggle('hidden', type !== 'questions');

    setSetupLockStatus('', '');

    if (type === 'pin') {
        resetSetupPin();
    } else if (type === 'pattern') {
        setTimeout(initSetupPatternCanvas, 50);
        resetSetupPattern();
    } else if (type === 'questions') {
        populateSetupQuestions();
    }

    setTimeout(() => {
        if (window.LiquidGlass) window.LiquidGlass.refresh();
    }, 50);
}

// ------------------------------------------
// Pattern Lock Engine (Setup + Unlock)
// ------------------------------------------
const PATTERN_GRID_NODES = [
    { index: 0, x: 45, y: 45 },
    { index: 1, x: 140, y: 45 },
    { index: 2, x: 235, y: 45 },
    { index: 3, x: 45, y: 140 },
    { index: 4, x: 140, y: 140 },
    { index: 5, x: 235, y: 140 },
    { index: 6, x: 45, y: 235 },
    { index: 7, x: 140, y: 235 },
    { index: 8, x: 235, y: 235 }
];

const PATTERN_MIDPOINTS = {
    '0-2': 1, '2-0': 1,
    '3-5': 4, '5-3': 4,
    '6-8': 7, '8-6': 7,
    '0-6': 3, '6-0': 3,
    '1-7': 4, '7-1': 4,
    '2-8': 5, '8-2': 5,
    '0-8': 4, '8-0': 4,
    '2-6': 4, '6-2': 4
};

function getPatternNodeAtPos(x, y, radius = 28) {
    for (let i = 0; i < PATTERN_GRID_NODES.length; i++) {
        const n = PATTERN_GRID_NODES[i];
        const dist = Math.hypot(n.x - x, n.y - y);
        if (dist <= radius) return n.index;
    }
    return null;
}

function drawPatternGrid(canvas, points = [], currentPos = null, state = 'normal') {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    let primaryColor = '#87cefa';
    let ringBgColor = 'rgba(135, 206, 250, 0.25)';

    if (state === 'error') {
        primaryColor = '#ff4757';
        ringBgColor = 'rgba(255, 71, 87, 0.3)';
    } else if (state === 'success') {
        primaryColor = '#51cf66';
        ringBgColor = 'rgba(81, 207, 102, 0.3)';
    }

    // 1. Draw connection lines
    if (points.length > 0) {
        ctx.beginPath();
        const firstNode = PATTERN_GRID_NODES[points[0]];
        ctx.moveTo(firstNode.x, firstNode.y);
        for (let i = 1; i < points.length; i++) {
            const n = PATTERN_GRID_NODES[points[i]];
            ctx.lineTo(n.x, n.y);
        }
        if (currentPos) {
            ctx.lineTo(currentPos.x, currentPos.y);
        }
        ctx.strokeStyle = primaryColor;
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.shadowColor = primaryColor;
        ctx.shadowBlur = 12;
        ctx.stroke();
        ctx.shadowBlur = 0;
    }

    // 2. Draw all 9 nodes
    for (let i = 0; i < PATTERN_GRID_NODES.length; i++) {
        const node = PATTERN_GRID_NODES[i];
        const isVisited = points.includes(i);

        if (isVisited) {
            ctx.beginPath();
            ctx.arc(node.x, node.y, 22, 0, Math.PI * 2);
            ctx.fillStyle = ringBgColor;
            ctx.fill();
            ctx.lineWidth = 2.5;
            ctx.strokeStyle = primaryColor;
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(node.x, node.y, 7, 0, Math.PI * 2);
            ctx.fillStyle = primaryColor;
            ctx.fill();
        } else {
            ctx.beginPath();
            ctx.arc(node.x, node.y, 18, 0, Math.PI * 2);
            ctx.lineWidth = 1.5;
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(node.x, node.y, 5, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
            ctx.fill();
        }
    }
}

function getPointerCanvasPos(canvas, e) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
        x: (e.clientX - rect.left) * scaleX,
        y: (e.clientY - rect.top) * scaleY
    };
}

// ------------------------------------------
// Pattern Setup Logic
// ------------------------------------------
let setupPatternStep = 1;
let setupPatternFirst = null;
let setupPatternConfirmed = null;
let isDrawingSetupPattern = false;
let currentSetupPattern = [];
let setupPatternCanvasInitialized = false;

function initSetupPatternCanvas() {
    const canvas = document.getElementById('setup-pattern-canvas');
    if (!canvas || setupPatternCanvasInitialized) {
        if (canvas) drawPatternGrid(canvas, []);
        return;
    }

    setupPatternCanvasInitialized = true;

    const onPointerDown = (e) => {
        e.preventDefault();
        try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
        isDrawingSetupPattern = true;
        currentSetupPattern = [];
        const pos = getPointerCanvasPos(canvas, e);
        const nodeIdx = getPatternNodeAtPos(pos.x, pos.y);
        if (nodeIdx !== null) {
            currentSetupPattern.push(nodeIdx);
        }
        drawPatternGrid(canvas, currentSetupPattern, pos);
    };

    const onPointerMove = (e) => {
        if (!isDrawingSetupPattern) return;
        e.preventDefault();
        const pos = getPointerCanvasPos(canvas, e);
        const nodeIdx = getPatternNodeAtPos(pos.x, pos.y);
        if (nodeIdx !== null && !currentSetupPattern.includes(nodeIdx)) {
            if (currentSetupPattern.length > 0) {
                const lastIdx = currentSetupPattern[currentSetupPattern.length - 1];
                const key = `${lastIdx}-${nodeIdx}`;
                if (PATTERN_MIDPOINTS[key] !== undefined) {
                    const mid = PATTERN_MIDPOINTS[key];
                    if (!currentSetupPattern.includes(mid)) {
                        currentSetupPattern.push(mid);
                    }
                }
            }
            currentSetupPattern.push(nodeIdx);
        }
        drawPatternGrid(canvas, currentSetupPattern, pos);
    };

    const onPointerUp = async (e) => {
        if (!isDrawingSetupPattern) return;
        isDrawingSetupPattern = false;
        try { canvas.releasePointerCapture(e.pointerId); } catch (_) {}

        const stepText = document.getElementById('setup-pattern-step-text');

        if (setupPatternStep === 1) {
            if (currentSetupPattern.length < 4) {
                setSetupLockStatus('Hình vẽ phải kết nối ít nhất 4 điểm!', 'error');
                drawPatternGrid(canvas, currentSetupPattern, null, 'error');
                canvas.classList.add('shake-anim');
                setTimeout(() => {
                    canvas.classList.remove('shake-anim');
                    currentSetupPattern = [];
                    drawPatternGrid(canvas, []);
                }, 600);
                return;
            }

            setupPatternFirst = [...currentSetupPattern];
            setupPatternStep = 2;
            currentSetupPattern = [];
            if (stepText) {
                stepText.innerHTML = 'Bước 2: Vẽ lại hình khóa để xác nhận';
            }
            setSetupLockStatus('Đã ghi nhận hình vẽ mẫu! Vui lòng vẽ lại một lần nữa để xác nhận.', 'info');
            drawPatternGrid(canvas, []);
        } else if (setupPatternStep === 2) {
            const isMatch = currentSetupPattern.length === setupPatternFirst.length &&
                currentSetupPattern.every((v, i) => v === setupPatternFirst[i]);

            if (isMatch) {
                setupPatternConfirmed = [...currentSetupPattern];
                if (stepText) {
                    stepText.innerHTML = '✅ Hình vẽ xác nhận khớp thành công!';
                }
                setSetupLockStatus('🎉 Hình vẽ đã xác nhận khớp! Hãy nhấn "Lưu Cài Đặt Khóa" bên dưới.', 'success');
                drawPatternGrid(canvas, setupPatternConfirmed, null, 'success');
            } else {
                if (stepText) {
                    stepText.innerHTML = '❌ Hình vẽ xác nhận không khớp!';
                }
                setSetupLockStatus('Hình vẽ xác nhận không khớp! Vui lòng vẽ lại từ Bước 1.', 'error');
                drawPatternGrid(canvas, currentSetupPattern, null, 'error');
                canvas.classList.add('shake-anim');
                setTimeout(() => {
                    canvas.classList.remove('shake-anim');
                    resetSetupPattern();
                }, 800);
            }
        }
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);

    drawPatternGrid(canvas, []);
}

function resetSetupPattern() {
    setupPatternStep = 1;
    setupPatternFirst = null;
    setupPatternConfirmed = null;
    currentSetupPattern = [];
    isDrawingSetupPattern = false;

    const stepText = document.getElementById('setup-pattern-step-text');
    if (stepText) {
        stepText.innerHTML = 'Bước 1: Vẽ hình khóa mẫu (kết nối tối thiểu 4 điểm)';
    }
    const canvas = document.getElementById('setup-pattern-canvas');
    if (canvas) {
        canvas.classList.remove('shake-anim');
        drawPatternGrid(canvas, []);
    }
}

// ------------------------------------------
// Pattern Unlock Logic
// ------------------------------------------
let isDrawingUnlockPattern = false;
let currentUnlockPattern = [];
let unlockPatternCanvasInitialized = false;

function initUnlockPatternCanvas() {
    const canvas = document.getElementById('unlock-pattern-canvas');
    if (!canvas) return;

    drawPatternGrid(canvas, []);

    if (unlockPatternCanvasInitialized) return;
    unlockPatternCanvasInitialized = true;

    const onPointerDown = (e) => {
        e.preventDefault();
        try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
        isDrawingUnlockPattern = true;
        currentUnlockPattern = [];
        setUnlockStatus('', '');
        const pos = getPointerCanvasPos(canvas, e);
        const nodeIdx = getPatternNodeAtPos(pos.x, pos.y);
        if (nodeIdx !== null) {
            currentUnlockPattern.push(nodeIdx);
        }
        drawPatternGrid(canvas, currentUnlockPattern, pos);
    };

    const onPointerMove = (e) => {
        if (!isDrawingUnlockPattern) return;
        e.preventDefault();
        const pos = getPointerCanvasPos(canvas, e);
        const nodeIdx = getPatternNodeAtPos(pos.x, pos.y);
        if (nodeIdx !== null && !currentUnlockPattern.includes(nodeIdx)) {
            if (currentUnlockPattern.length > 0) {
                const lastIdx = currentUnlockPattern[currentUnlockPattern.length - 1];
                const key = `${lastIdx}-${nodeIdx}`;
                if (PATTERN_MIDPOINTS[key] !== undefined) {
                    const mid = PATTERN_MIDPOINTS[key];
                    if (!currentUnlockPattern.includes(mid)) {
                        currentUnlockPattern.push(mid);
                    }
                }
            }
            currentUnlockPattern.push(nodeIdx);
        }
        drawPatternGrid(canvas, currentUnlockPattern, pos);
    };

    const onPointerUp = async (e) => {
        if (!isDrawingUnlockPattern) return;
        isDrawingUnlockPattern = false;
        try { canvas.releasePointerCapture(e.pointerId); } catch (_) {}

        if (currentUnlockPattern.length < 4) {
            setUnlockStatus('Hình vẽ không hợp lệ (quá ngắn)!', 'error');
            drawPatternGrid(canvas, currentUnlockPattern, null, 'error');
            canvas.classList.add('shake-anim');
            setTimeout(() => {
                canvas.classList.remove('shake-anim');
                currentUnlockPattern = [];
                drawPatternGrid(canvas, []);
            }, 600);
            return;
        }

        const patternStr = currentUnlockPattern.join(',');
        const hash = await hashQuickLockSecret(patternStr);

        if (myQuickLockData && hash === myQuickLockData.hash) {
            drawPatternGrid(canvas, currentUnlockPattern, null, 'success');
            setUnlockStatus('🎉 Mở khóa thành công!', 'success');
            setTimeout(completeQuickUnlock, 250);
        } else {
            drawPatternGrid(canvas, currentUnlockPattern, null, 'error');
            canvas.classList.add('shake-anim');
            setUnlockStatus('❌ Hình vẽ không đúng, vui lòng thử lại!', 'error');
            setTimeout(() => {
                canvas.classList.remove('shake-anim');
                currentUnlockPattern = [];
                drawPatternGrid(canvas, []);
            }, 700);
        }
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
}

// ------------------------------------------
// 6-Digit PIN Logic (Randomized Keypad + Keyboard)
// ------------------------------------------

function getShuffledDigits() {
    const digits = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
    for (let i = digits.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [digits[i], digits[j]] = [digits[j], digits[i]];
    }
    return digits;
}

function renderKeypadHTML(containerId, onDigitFnName, onClearFnName, onBackspaceFnName) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const digits = getShuffledDigits();
    let html = '';
    for (let i = 0; i < 9; i++) {
        html += `<button type="button" class="pin-key" onclick="${onDigitFnName}('${digits[i]}')">${digits[i]}</button>`;
    }
    // Row 4: Clear, 10th digit, Backspace
    html += `<button type="button" class="pin-key pin-key-action" onclick="${onClearFnName}()" title="Xóa toàn bộ">
        <span class="material-symbols-outlined" style="font-size: 18px;">restart_alt</span>
    </button>`;
    html += `<button type="button" class="pin-key" onclick="${onDigitFnName}('${digits[9]}')">${digits[9]}</button>`;
    html += `<button type="button" class="pin-key pin-key-action" onclick="${onBackspaceFnName}()" title="Xóa ký tự vừa nhập">
        <span class="material-symbols-outlined" style="font-size: 20px;">backspace</span>
    </button>`;

    container.innerHTML = html;
}

// --- Unlock PIN Logic ---
let unlockEnteredPin = '';

function renderUnlockPinKeypad() {
    renderKeypadHTML('unlock-pin-keypad', 'handlePinKeyClick', 'handlePinKeyClear', 'handlePinKeyBackspace');
}

function updateUnlockPinDots(state = 'normal') {
    const container = document.getElementById('unlock-pin-dots');
    if (!container) return;
    const dots = container.querySelectorAll('.pin-dot');
    dots.forEach((dot, idx) => {
        dot.className = 'pin-dot';
        if (idx < unlockEnteredPin.length) {
            dot.classList.add('filled');
        }
        if (state === 'error') dot.classList.add('error');
        if (state === 'success') dot.classList.add('success');
    });
}

function handlePinKeyClick(digit) {
    if (activeQuickUnlockType !== 'pin') return;
    if (unlockEnteredPin.length >= 6) return;

    unlockEnteredPin += digit.toString();
    updateUnlockPinDots('normal');
    setUnlockStatus('', '');

    if (unlockEnteredPin.length === 6) {
        setTimeout(verifyPinUnlock, 120);
    }
}

function handlePinKeyBackspace() {
    if (activeQuickUnlockType !== 'pin') return;
    if (unlockEnteredPin.length > 0) {
        unlockEnteredPin = unlockEnteredPin.slice(0, -1);
        updateUnlockPinDots('normal');
    }
}

function handlePinKeyClear() {
    if (activeQuickUnlockType !== 'pin') return;
    unlockEnteredPin = '';
    updateUnlockPinDots('normal');
    renderUnlockPinKeypad();
}

async function verifyPinUnlock() {
    if (unlockEnteredPin.length !== 6) return;

    const hash = await hashQuickLockSecret(unlockEnteredPin);
    if (myQuickLockData && hash === myQuickLockData.hash) {
        updateUnlockPinDots('success');
        setUnlockStatus('🎉 Mã PIN chính xác!', 'success');
        setTimeout(completeQuickUnlock, 250);
    } else {
        updateUnlockPinDots('error');
        const container = document.getElementById('unlock-pin-dots');
        if (container) {
            container.classList.add('shake-anim');
        }
        setUnlockStatus('❌ Mã PIN không chính xác, vui lòng nhập lại!', 'error');
        setTimeout(() => {
            if (container) container.classList.remove('shake-anim');
            unlockEnteredPin = '';
            updateUnlockPinDots('normal');
            // Reshuffle keypad on failed attempt (banking style)
            renderUnlockPinKeypad();
        }, 700);
    }
}

// --- Setup PIN Logic ---
let setupPinStep = 1;
let setupPinFirst = '';
let setupPinConfirmed = '';
let setupPinCurrent = '';

function renderSetupPinKeypad() {
    renderKeypadHTML('setup-pin-keypad', 'handleSetupPinKeyClick', 'handleSetupPinKeyClear', 'handleSetupPinKeyBackspace');
}

function updateSetupPinDots(state = 'normal') {
    const container = document.getElementById('setup-pin-dots');
    if (!container) return;
    const dots = container.querySelectorAll('.pin-dot');
    dots.forEach((dot, idx) => {
        dot.className = 'pin-dot';
        if (idx < setupPinCurrent.length) {
            dot.classList.add('filled');
        }
        if (state === 'error') dot.classList.add('error');
        if (state === 'success') dot.classList.add('success');
    });
}

function resetSetupPin() {
    setupPinStep = 1;
    setupPinFirst = '';
    setupPinConfirmed = '';
    setupPinCurrent = '';
    const stepText = document.getElementById('setup-pin-step-text');
    if (stepText) stepText.innerHTML = 'Bước 1: Nhập mã PIN 6 số mới';
    setSetupLockStatus('', '');
    updateSetupPinDots('normal');
    renderSetupPinKeypad();
}

function handleSetupPinKeyClick(digit) {
    if (selectedQuickLockSetupType !== 'pin') return;
    if (setupPinCurrent.length >= 6) return;

    setupPinCurrent += digit.toString();
    updateSetupPinDots('normal');
    setSetupLockStatus('', '');

    if (setupPinCurrent.length === 6) {
        setTimeout(processSetupPinStepCompletion, 150);
    }
}

function handleSetupPinKeyBackspace() {
    if (selectedQuickLockSetupType !== 'pin') return;
    if (setupPinCurrent.length > 0) {
        setupPinCurrent = setupPinCurrent.slice(0, -1);
        updateSetupPinDots('normal');
    }
}

function handleSetupPinKeyClear() {
    if (selectedQuickLockSetupType !== 'pin') return;
    setupPinCurrent = '';
    updateSetupPinDots('normal');
    renderSetupPinKeypad();
}

function processSetupPinStepCompletion() {
    const stepText = document.getElementById('setup-pin-step-text');

    if (setupPinStep === 1) {
        setupPinFirst = setupPinCurrent;
        setupPinStep = 2;
        setupPinCurrent = '';
        if (stepText) {
            stepText.innerHTML = 'Bước 2: Nhập lại mã PIN 6 số để xác nhận';
        }
        setSetupLockStatus('Đã ghi nhận mã PIN mẫu! Vui lòng nhập lại một lần nữa để xác nhận.', 'info');
        updateSetupPinDots('normal');
        // Reshuffle keypad for step 2!
        renderSetupPinKeypad();
    } else if (setupPinStep === 2) {
        if (setupPinCurrent === setupPinFirst) {
            setupPinConfirmed = setupPinCurrent;
            if (stepText) {
                stepText.innerHTML = '✅ Mã PIN xác nhận khớp thành công!';
            }
            updateSetupPinDots('success');
            setSetupLockStatus('🎉 Mã PIN đã xác nhận khớp! Hãy nhấn "Lưu Cài Đặt Khóa" bên dưới.', 'success');
        } else {
            if (stepText) {
                stepText.innerHTML = '❌ Mã PIN xác nhận không khớp!';
            }
            updateSetupPinDots('error');
            const container = document.getElementById('setup-pin-dots');
            if (container) container.classList.add('shake-anim');
            setSetupLockStatus('Mã PIN xác nhận không khớp! Vui lòng nhập lại từ Bước 1.', 'error');
            setTimeout(() => {
                if (container) container.classList.remove('shake-anim');
                resetSetupPin();
            }, 800);
        }
    }
}

// --- Keyboard listener for PIN entry ---
window.addEventListener('keydown', (e) => {
    // 1. If unlock modal is active and type is pin
    const unlockModal = document.getElementById('quick-unlock-modal');
    if (unlockModal && !unlockModal.classList.contains('hidden') && activeQuickUnlockType === 'pin') {
        if (e.key >= '0' && e.key <= '9') {
            e.preventDefault();
            handlePinKeyClick(e.key);
        } else if (e.key === 'Backspace') {
            e.preventDefault();
            handlePinKeyBackspace();
        } else if (e.key === 'Escape') {
            e.preventDefault();
            handlePinKeyClear();
        }
        return;
    }

    // 2. If setup modal is active and tab is pin
    const setupModal = document.getElementById('quick-lock-setup-modal');
    if (setupModal && !setupModal.classList.contains('hidden') && selectedQuickLockSetupType === 'pin') {
        if (e.key >= '0' && e.key <= '9') {
            e.preventDefault();
            handleSetupPinKeyClick(e.key);
        } else if (e.key === 'Backspace') {
            e.preventDefault();
            handleSetupPinKeyBackspace();
        } else if (e.key === 'Escape') {
            e.preventDefault();
            handleSetupPinKeyClear();
        }
        return;
    }
});

// ------------------------------------------
// Security Questions Logic (Setup + Unlock)
// ------------------------------------------
function populateSetupQuestions() {
    const s1 = document.getElementById('setup-q1-select');
    const s2 = document.getElementById('setup-q2-select');
    const s3 = document.getElementById('setup-q3-select');

    if (!s1 || !s2 || !s3) return;

    const renderOptions = (selectEl, defaultIndex) => {
        selectEl.innerHTML = '';
        SECURITY_QUESTION_TEMPLATES.forEach((q, idx) => {
            const opt = document.createElement('option');
            opt.value = q.id;
            opt.textContent = q.text;
            if (idx === defaultIndex) opt.selected = true;
            selectEl.appendChild(opt);
        });
    };

    renderOptions(s1, 0); // dob
    renderOptions(s2, 1); // nickname
    renderOptions(s3, 2); // father_name

    if (myQuickLockType === 'questions' && myQuickLockData?.items?.length === 3) {
        s1.value = myQuickLockData.items[0].id;
        s2.value = myQuickLockData.items[1].id;
        s3.value = myQuickLockData.items[2].id;
    }

    const a1 = document.getElementById('setup-q1-answer');
    const a2 = document.getElementById('setup-q2-answer');
    const a3 = document.getElementById('setup-q3-answer');
    if (a1) a1.value = '';
    if (a2) a2.value = '';
    if (a3) a3.value = '';
}

function populateUnlockQuestions() {
    const select = document.getElementById('unlock-question-select');
    const answerInput = document.getElementById('unlock-question-answer');
    if (!select) return;

    select.innerHTML = '';
    if (myQuickLockData?.items && Array.isArray(myQuickLockData.items)) {
        myQuickLockData.items.forEach(item => {
            const opt = document.createElement('option');
            opt.value = item.id;
            opt.textContent = item.text;
            select.appendChild(opt);
        });
    }

    if (answerInput) {
        answerInput.value = '';
        setTimeout(() => answerInput.focus(), 150);
    }
}

async function verifyQuestionUnlock() {
    if (activeQuickUnlockType !== 'questions') return;

    const select = document.getElementById('unlock-question-select');
    const answerInput = document.getElementById('unlock-question-answer');
    const qId = select?.value;
    const answer = (answerInput?.value || '').trim();

    if (!answer) {
        setUnlockStatus('Vui lòng nhập câu trả lời của bạn!', 'error');
        if (answerInput) answerInput.focus();
        return;
    }

    const item = myQuickLockData?.items?.find(i => i.id === qId);
    if (!item) {
        setUnlockStatus('Không tìm thấy thông tin câu hỏi này!', 'error');
        return;
    }

    const answerHash = await hashQuickLockSecret(answer);
    if (answerHash === item.hash) {
        setUnlockStatus('🎉 Câu trả lời chính xác!', 'success');
        setTimeout(completeQuickUnlock, 250);
    } else {
        setUnlockStatus('❌ Câu trả lời không chính xác, vui lòng thử lại!', 'error');
        if (answerInput) {
            answerInput.classList.add('shake-anim');
            setTimeout(() => answerInput.classList.remove('shake-anim'), 600);
            answerInput.select();
        }
    }
}

// ------------------------------------------
// Save Quick Lock Configuration
// ------------------------------------------
async function saveQuickLockConfiguration() {
    const saveBtn = document.getElementById('btn-save-quick-lock');
    setSetupLockStatus('', '');

    let lockData = null;

    if (selectedQuickLockSetupType === 'pin') {
        if (!setupPinConfirmed || setupPinConfirmed.length !== 6) {
            setSetupLockStatus('Vui lòng hoàn tất đủ 2 bước nhập và xác nhận mã PIN 6 số trên bàn phím!', 'error');
            return;
        }

        const hash = await hashQuickLockSecret(setupPinConfirmed);
        lockData = { type: 'pin', hash };

    } else if (selectedQuickLockSetupType === 'pattern') {
        if (!setupPatternConfirmed || setupPatternConfirmed.length < 4) {
            setSetupLockStatus('Vui lòng hoàn tất đủ 2 bước vẽ và xác nhận hình khóa!', 'error');
            return;
        }

        const patternStr = setupPatternConfirmed.join(',');
        const hash = await hashQuickLockSecret(patternStr);
        lockData = { type: 'pattern', hash };

    } else if (selectedQuickLockSetupType === 'questions') {
        const q1 = document.getElementById('setup-q1-select')?.value;
        const q2 = document.getElementById('setup-q2-select')?.value;
        const q3 = document.getElementById('setup-q3-select')?.value;

        const a1 = (document.getElementById('setup-q1-answer')?.value || '').trim();
        const a2 = (document.getElementById('setup-q2-answer')?.value || '').trim();
        const a3 = (document.getElementById('setup-q3-answer')?.value || '').trim();

        if (q1 === q2 || q1 === q3 || q2 === q3) {
            setSetupLockStatus('Vui lòng chọn 3 câu hỏi hoàn toàn khác nhau!', 'error');
            return;
        }

        if (!a1 || !a2 || !a3) {
            setSetupLockStatus('Vui lòng nhập câu trả lời cho cả 3 câu hỏi!', 'error');
            return;
        }

        const getQText = (id) => SECURITY_QUESTION_TEMPLATES.find(t => t.id === id)?.text || id;
        const [h1, h2, h3] = await Promise.all([
            hashQuickLockSecret(a1),
            hashQuickLockSecret(a2),
            hashQuickLockSecret(a3)
        ]);

        lockData = {
            type: 'questions',
            items: [
                { id: q1, text: getQText(q1), hash: h1 },
                { id: q2, text: getQText(q2), hash: h2 },
                { id: q3, text: getQText(q3), hash: h3 }
            ]
        };
    } else {
        setSetupLockStatus('Phương thức khóa không hợp lệ!', 'error');
        return;
    }

    if (saveBtn) {
        saveBtn.disabled = true;
        saveBtn.innerHTML = '<span class="material-symbols-outlined" style="font-size: 18px;">hourglass_top</span> Đang lưu...';
    }

    try {
        const sp = getSupabaseAuth();
        if (sp && currentUserId) {
            try {
                const updatePayload = {
                    id: currentUserId,
                    quick_lock_type: selectedQuickLockSetupType,
                    quick_lock_data: lockData,
                    updated_at: new Date().toISOString()
                };
                const { error } = await sp.from('profiles').upsert([updatePayload]);
                if (error) {
                    console.warn('Supabase upsert quick_lock failed (columns may need to be added to DB):', error.message);
                }
            } catch (e) {
                console.warn('Supabase upsert error:', e);
            }
        }

        localStorage.setItem('musiclive_quick_lock_type', selectedQuickLockSetupType);
        localStorage.setItem('musiclive_quick_lock_data', JSON.stringify(lockData));

        myQuickLockType = selectedQuickLockSetupType;
        myQuickLockData = lockData;

        updateQuickLockStatusUI();

        setSetupLockStatus('🎉 Đã lưu phương thức Đăng Nhập Nhanh thành công!', 'success');
        if (typeof showToastNotification === 'function') {
            showToastNotification('🔒 Đã kích hoạt Đăng Nhập Nhanh thành công!');
        }

        setTimeout(() => {
            closeQuickLockSetupModal();
        }, 1200);

    } catch (err) {
        console.error('Save quick lock error:', err);
        setSetupLockStatus(err.message || 'Lỗi khi lưu cài đặt khóa', 'error');
    } finally {
        if (saveBtn) {
            saveBtn.disabled = false;
            saveBtn.innerHTML = '<span class="material-symbols-outlined" style="font-size: 18px;">check</span> Lưu Cài Đặt Khóa';
        }
    }
}

// ------------------------------------------
// Quick Unlock Screen Lifecycle
// ------------------------------------------
let pendingUnlockSessionUser = null;
let pendingUnlockProfile = null;
let activeQuickUnlockType = '';

function showQuickUnlockScreen(user, profile) {
    pendingUnlockSessionUser = user;
    pendingUnlockProfile = profile;

    const modal = document.getElementById('quick-unlock-modal');
    if (!modal) return;

    const avatarEl = document.getElementById('unlock-user-avatar');
    const nameEl = document.getElementById('unlock-user-name');
    const emailEl = document.getElementById('unlock-user-email');

    const displayName = profile?.display_name || profile?.username || user.user_metadata?.full_name || user.email?.split('@')[0] || 'Người dùng';
    const avatarUrl = (profile?.avatar_url || user.user_metadata?.avatar_url || user.user_metadata?.picture || '').trim();
    const email = user.email || '';

    if (avatarEl) {
        avatarEl.setAttribute('referrerpolicy', 'no-referrer');
        avatarEl.dataset.triedProxy = '';
        avatarEl.onerror = function() {
            if (!this.dataset.triedProxy && avatarUrl && !avatarUrl.startsWith('/') && !avatarUrl.startsWith('data:')) {
                this.dataset.triedProxy = '1';
                this.src = `/api/avatar-proxy?url=${encodeURIComponent(avatarUrl)}`;
            } else {
                this.onerror = null;
                this.src = '/assets/images/placeholder.svg';
            }
        };
        avatarEl.src = avatarUrl || '/assets/images/placeholder.svg';
    }
    if (nameEl) nameEl.textContent = displayName;
    if (emailEl) emailEl.textContent = email;

    setUnlockStatus('', '');

    const pinSec = document.getElementById('unlock-pin-section');
    const patSec = document.getElementById('unlock-pattern-section');
    const qSec = document.getElementById('unlock-questions-section');

    if (pinSec) pinSec.classList.add('hidden');
    if (patSec) patSec.classList.add('hidden');
    if (qSec) qSec.classList.add('hidden');

    activeQuickUnlockType = myQuickLockType;

    const promptText = document.getElementById('unlock-prompt-text');

    if (myQuickLockType === 'pin') {
        if (pinSec) pinSec.classList.remove('hidden');
        if (promptText) promptText.textContent = 'Nhập mã PIN 6 số để mở khóa';
        unlockEnteredPin = '';
        updateUnlockPinDots('normal');
        renderUnlockPinKeypad();
    } else if (myQuickLockType === 'pattern') {
        if (patSec) patSec.classList.remove('hidden');
        if (promptText) promptText.textContent = 'Vẽ hình khóa để mở khóa';
        setTimeout(initUnlockPatternCanvas, 50);
    } else if (myQuickLockType === 'questions') {
        if (qSec) qSec.classList.remove('hidden');
        if (promptText) promptText.textContent = 'Chọn 1 trong 3 câu hỏi bảo mật để mở khóa';
        populateUnlockQuestions();
    } else {
        completeQuickUnlock();
        return;
    }

    document.getElementById('login-section')?.classList.add('hidden');
    document.getElementById('main-room')?.classList.add('hidden');
    modal.classList.remove('hidden');
    setTimeout(() => { if (window.LiquidGlass) window.LiquidGlass.refresh(); }, 50);
}

async function completeQuickUnlock() {
    const modal = document.getElementById('quick-unlock-modal');
    if (modal) modal.classList.add('hidden');

    if (typeof showToastNotification === 'function') {
        showToastNotification('🔓 Mở khóa thành công!');
    }

    if (pendingUnlockSessionUser) {
        await handleAuthSuccess(pendingUnlockSessionUser, pendingUnlockProfile);
    } else {
        joinRoom();
    }
}

function joinRoom() {
    const name = myUsername || localStorage.getItem('musiclive_username') || 'Người dùng';
    const nameColor = myNameColor || localStorage.getItem('musiclive_namecolor') || '#3ea6ff';
    const userId = currentUserId || localStorage.getItem('musiclive_user_id') || null;
    const role = myRole || localStorage.getItem('musiclive_user_role') || 'member';

    myUsername = name;
    myNameColor = nameColor;

    if (player && typeof player.playVideo === 'function') {
        try { player.playVideo(); } catch (e) {}
    }

    const savedPremiumFlag = (
        localStorage.getItem('musiclive_premium_' + (userId || name.toLowerCase())) === 'true' ||
        role === 'admin' ||
        role === 'premium'
    );

    socket.emit('joinRoom', {
        name,
        nameColor,
        userId,
        role,
        isAdmin: (role === 'admin'),
        isPremium: savedPremiumFlag
    });
}

async function initSupabaseAuth() {
    setupOtpInputHandlers();

    const sp = getSupabaseAuth();
    if (!sp) {
        isAuthInitialized = true;
        return;
    }

    try {
        // Detect if user arrived via email confirmation link
        const isFromEmailConfirm = window.location.hash && (window.location.hash.includes('access_token') || window.location.hash.includes('type=signup'));
        if (isFromEmailConfirm) {
            setAuthStatus('Đang xác thực liên kết email...', 'info');
        }

        const { data: { session } } = await sp.auth.getSession();
        if (session && session.user) {
            let profile = null;
            try {
                let profRes = await sp
                    .from('profiles')
                    .select('username, display_name, phone, name_color, role, avatar_url, quick_lock_type, quick_lock_data')
                    .eq('id', session.user.id)
                    .maybeSingle();

                if (profRes.error && profRes.error.message && profRes.error.message.includes('quick_lock')) {
                    profRes = await sp
                        .from('profiles')
                        .select('username, display_name, phone, name_color, role, avatar_url')
                        .eq('id', session.user.id)
                        .maybeSingle();
                }

                if (profRes.data && !profRes.error) {
                    profile = profRes.data;
                }
            } catch (pErr) {
                console.warn('Profile fetch error:', pErr);
            }

            const qType = profile?.quick_lock_type || localStorage.getItem('musiclive_quick_lock_type');
            let qData = profile?.quick_lock_data;
            if (!qData) {
                try {
                    const localQData = localStorage.getItem('musiclive_quick_lock_data');
                    if (localQData) qData = JSON.parse(localQData);
                } catch (_) {}
            }

            if (qType && qData) {
                myQuickLockType = qType;
                myQuickLockData = qData;
                localStorage.setItem('musiclive_quick_lock_type', qType);
                localStorage.setItem('musiclive_quick_lock_data', JSON.stringify(qData));

                // Intercept with Quick Unlock modal!
                showQuickUnlockScreen(session.user, profile);
            } else {
                await handleAuthSuccess(session.user, profile);
                openQuickLockSetupModal(true);
            }
        } else {
            localStorage.removeItem('musiclive_user_id');
            localStorage.removeItem('musiclive_user_role');
            currentUserId = null;
            myRole = '';
        }
    } catch (e) {
        console.warn('Check Supabase session error:', e);
    } finally {
        isAuthInitialized = true;
    }

    sp.auth.onAuthStateChange(async (event, session) => {
        if (event === 'SIGNED_IN' && session && session.user) {
            const mainRoom = document.getElementById('main-room');
            const unlockModal = document.getElementById('quick-unlock-modal');
            const isUnlockActive = unlockModal && !unlockModal.classList.contains('hidden');

            if (window.location.hash && (window.location.hash.includes('access_token') || window.location.hash.includes('type=signup'))) {
                try {
                    window.history.replaceState({}, document.title, window.location.pathname);
                } catch (_) {}
                setAuthStatus('Xác thực email thành công! Đang vào phòng...', 'success');
            }

            if ((!mainRoom || mainRoom.classList.contains('hidden')) && !isUnlockActive) {
                await handleAuthSuccess(session.user);
                if (!myQuickLockType) {
                    openQuickLockSetupModal(true);
                }
            }
        }
    });
}

// Initialize Supabase Auth on script execution
initSupabaseAuth();

socket.on('authResult', (res) => {
    if (res.success) {
        myRole = res.role;
        window.myIsPremium = Boolean(res.isPremium || myRole === 'admin' || myRole === 'premium');
        if (typeof applyPremiumAccessUI === 'function') {
            applyPremiumAccessUI();
        }

        if (res.userProfile) {
            if (res.userProfile.displayName) myDisplayName = res.userProfile.displayName;
            if (res.userProfile.username) myRawUsername = res.userProfile.username;
            if (res.userProfile.avatarUrl) myAvatarUrl = res.userProfile.avatarUrl;
        }
        updateNavbarAvatarUI(myAvatarUrl);

        if (myRole === 'admin') {
            localStorage.setItem('musiclive_admin_type', 'main');
        } else {
            localStorage.removeItem('musiclive_admin_type');
            localStorage.removeItem('musiclive_password');
        }

        document.getElementById('login-section').classList.add('hidden');
        document.getElementById('main-room').classList.remove('hidden');
        initFocusMode();
        if (res.quizPublicState && res.quizPublicState.active) {
            currentQuizState = res.quizPublicState;
            renderMultiplayerQuizState(currentQuizState);
        } else if (typeof currentQuizState !== 'undefined' && currentQuizState && currentQuizState.active) {
            renderMultiplayerQuizState(currentQuizState);
        }

        if (res.currentVideoTitle) {
            document.title = res.currentVideoTitle;
            document.getElementById('welcome-title').innerText = res.currentVideoTitle;
            fetchLyrics(res.currentVideoTitle);
        }

        if (res.chatHistory && Array.isArray(res.chatHistory)) {
            document.getElementById('chat-box-ui').innerHTML = '';
            lastChatSenderId = null;
            isLoadingChatHistory = true;
            res.chatHistory.forEach(msg => {
                const listeners = socket.listeners('newMessage');
                listeners.forEach(fn => fn({ ...msg, isHistory: true }));
            });
            isLoadingChatHistory = false;
        }


        const navRight = document.getElementById('navbar-right');
        navRight.classList.remove('hidden');
        const navUsername = document.getElementById('navbar-username');
        navUsername.textContent = myUsername;
        navUsername.style.color = myNameColor;

        loadUserBackgrounds(myUsername);


        document.getElementById('navbar-search').classList.remove('hidden');
        document.getElementById('menu-btn').classList.remove('hidden');

        if (myRole === 'admin') {
            document.body.classList.add('admin-mode');
            document.getElementById('btn-sp-play-toggle')?.classList.remove('hidden');
            document.getElementById('btn-next-song')?.classList.remove('hidden');
            document.getElementById('btn-loop')?.classList.remove('hidden');
            document.getElementById('btn-clear-history')?.classList.remove('hidden');
            const djRadioBtn = document.getElementById('btn-dj-radio');
            if (djRadioBtn) djRadioBtn.classList.remove('hidden');
            document.getElementById('btn-start-game')?.classList.remove('hidden');
            if (document.getElementById('player-container')) document.getElementById('player-container').style.pointerEvents = 'auto';
            const sidebarQuizAdmin = document.getElementById('sidebar-quiz-admin');
            if (sidebarQuizAdmin) sidebarQuizAdmin.classList.remove('hidden');
            const sidebarPremAdmin = document.getElementById('sidebar-premium-admin');
            if (sidebarPremAdmin) sidebarPremAdmin.classList.remove('hidden');
            if (typeof loadPremiumAdminData === 'function') loadPremiumAdminData();
            setTimeout(() => { if (window.LiquidGlass) window.LiquidGlass.refresh(); }, 60);
        } else {
            document.body.classList.remove('admin-mode');
            document.getElementById('btn-sp-play-toggle')?.classList.add('hidden');
            document.getElementById('btn-next-song')?.classList.add('hidden');
            document.getElementById('btn-loop')?.classList.add('hidden');
            document.getElementById('btn-dj-radio')?.classList.add('hidden');
            document.getElementById('btn-clear-history')?.classList.add('hidden');
            document.getElementById('btn-start-game')?.classList.add('hidden');
            document.getElementById('sidebar-quiz-admin')?.classList.add('hidden');
            document.getElementById('sidebar-premium-admin')?.classList.add('hidden');
            const premAdminCol = document.getElementById('premium-admin-column');
            if (premAdminCol && !premAdminCol.classList.contains('hidden')) {
                showTab('home');
            }
        }
        document.getElementById('sync-btn').classList.remove('hidden');

        if (res.djRadioMode !== undefined && typeof updateDjRadioUI === 'function') {
            updateDjRadioUI(res.djRadioMode);
        }

        if (res.currentVideoId && typeof extractAndApplySongTheme === 'function') {
            extractAndApplySongTheme(res.currentVideoId);
        }


        if (res.drawGame && res.drawGame.active && res.drawGame.state === 'playing') {
            document.getElementById('draw-game-overlay').classList.remove('hidden');
            renderDrawScores(res.drawGame.scores || {});
            socket.emit('requestCanvasHistory');
        }


        if (res.loopMode !== undefined) {
            isLoopMode = res.loopMode;
            updateLoopUI();
        }

        initialVideoId = res.currentVideoId;
        // Video mặc định = bài phát gần nhất trong lịch sử: chỉ nạp sẵn (không tự phát)
        const isCueOnly = !!res.isLastPlayedFallback;
        window.pendingCueOnly = isCueOnly;
        if (!player) {
            createPlayer();
        } else if (typeof player.loadVideoById === 'function') {
            if (initialVideoId) {
                window.ignoreNextStateChange = true;
                window.lastSyncTime = Date.now() + 2000;
                if (isPlayerReady) {
                    if (isCueOnly && typeof player.cueVideoById === 'function') {
                        player.cueVideoById(initialVideoId);
                    } else {
                        player.loadVideoById(initialVideoId);
                        setTimeout(() => socket.emit('requestSync'), 1000);
                    }
                } else {
                    pendingVideoId = initialVideoId;
                }
            } else {
                player.stopVideo();
            }
        } else if (initialVideoId) {
            pendingVideoId = initialVideoId;
        }
        updatePlaylistUI(res.playlist);
        if (res.pinnedMessage) updatePinnedMessageUI(res.pinnedMessage);
        if (res.caroGame) updateCaroUI(res.caroGame);
        if (res.chessGame) socket._callbacks['$chessUpdate'][0](res.chessGame);
        if (res.xiangqiGame && socket._callbacks['$xiangqiUpdate']) socket._callbacks['$xiangqiUpdate'][0](res.xiangqiGame);
        if (res.unoPublicState && socket._callbacks['$unoUpdate']) socket._callbacks['$unoUpdate'][0](res.unoPublicState);
    } else {
        alert(res.message);
    }
});


async function logout() {
    const sp = getSupabaseAuth();
    if (sp) {
        try {
            await sp.auth.signOut();
        } catch (e) {
            console.warn('Supabase signOut error:', e);
        }
    }

    localStorage.removeItem('musiclive_username');
    localStorage.removeItem('musiclive_display_name');
    localStorage.removeItem('musiclive_raw_username');
    localStorage.removeItem('musiclive_phone');
    localStorage.removeItem('musiclive_avatar_url');
    localStorage.removeItem('musiclive_namecolor');
    localStorage.removeItem('musiclive_admin_type');
    localStorage.removeItem('musiclive_password');
    localStorage.removeItem('musiclive_user_id');
    localStorage.removeItem('musiclive_user_role');
    localStorage.removeItem('musiclive_quick_lock_type');
    localStorage.removeItem('musiclive_quick_lock_data');

    myRole = '';
    myUsername = '';
    myDisplayName = '';
    myRawUsername = '';
    myPhone = '';
    myAvatarUrl = '';
    myNameColor = '#3ea6ff';
    currentUserId = null;
    myQuickLockType = '';
    myQuickLockData = null;
    unlockEnteredPin = '';
    currentUnlockPattern = [];
    activeQuickUnlockType = '';
    updateNavbarAvatarUI('');
    updateQuickLockStatusUI();

    resetBackgroundsToDefault();

    const unlockModal = document.getElementById('quick-unlock-modal');
    if (unlockModal) unlockModal.classList.add('hidden');
    const setupModal = document.getElementById('quick-lock-setup-modal');
    if (setupModal) setupModal.classList.add('hidden');

    document.getElementById('main-room').classList.add('hidden');
    document.getElementById('login-section').classList.remove('hidden');
    document.getElementById('navbar-right').classList.add('hidden');
    document.getElementById('navbar-search').classList.add('hidden');
    document.getElementById('menu-btn').classList.add('hidden');

    document.body.classList.remove('admin-mode');
    document.getElementById('btn-sp-play-toggle')?.classList.add('hidden');
    document.getElementById('btn-next-song')?.classList.add('hidden');
    document.getElementById('btn-loop')?.classList.add('hidden');
    document.getElementById('btn-dj-radio')?.classList.add('hidden');
    document.getElementById('btn-clear-history')?.classList.add('hidden');
    document.getElementById('btn-start-game')?.classList.add('hidden');
    document.getElementById('sidebar-quiz-admin')?.classList.add('hidden');
    document.getElementById('sidebar-premium-admin')?.classList.add('hidden');
    document.getElementById('sync-btn')?.classList.add('hidden');

    const emailIn = document.getElementById('login-email');
    const pwdIn = document.getElementById('login-password');
    const signupUser = document.getElementById('signup-username');
    const signupEmail = document.getElementById('signup-email');
    const signupPwd = document.getElementById('signup-password');

    if (emailIn) emailIn.value = '';
    if (pwdIn) pwdIn.value = '';
    if (signupUser) signupUser.value = '';
    if (signupEmail) signupEmail.value = '';
    if (signupPwd) signupPwd.value = '';
    setAuthStatus('', '');

    document.getElementById('chat-box-ui').innerHTML = '';
    lastChatSenderId = null;

    socket.disconnect();
    socket.connect();
}

let soundEnabled = true;
function toggleSound() {
    soundEnabled = !soundEnabled;
    document.getElementById('sound-btn').innerHTML = soundEnabled ? '<span class="material-symbols-outlined" style="font-size:18px;">notifications_active</span>' : '<span class="material-symbols-outlined" style="font-size:18px;">notifications_off</span>';
}

function playChatSound() {
    if (!soundEnabled) return;
    try {
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.type = 'sine';
        osc.frequency.setValueAtTime(800, ctx.currentTime);
        gain.gain.setValueAtTime(0.1, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.1);
        osc.start();
        osc.stop(ctx.currentTime + 0.1);
    } catch (e) { }
}

let currentReply = null;

function setReply(id, name, text) {
    currentReply = { id, name, text };
    document.getElementById('reply-container').classList.remove('hidden');
    document.getElementById('reply-author').innerText = name;
    document.getElementById('reply-text').innerText = text;
    document.getElementById('chat-input').focus();
}

function cancelReply() {
    currentReply = null;
    document.getElementById('reply-container').classList.add('hidden');
}

function openWebstockModal() {
    const dlg = document.getElementById('webstock-modal');
    const iframe = document.getElementById('webstock-modal-iframe');
    if (!dlg) return;
    if (iframe && !iframe.getAttribute('src')) {
        iframe.setAttribute('src', '/webstock/');
    }
    openDialogSafe(dlg);
}

function closeWebstockModal() {
    closeDialogSafe(document.getElementById('webstock-modal'));
}

function toggleChatToolsMenu(event) {
    if (event) event.stopPropagation();
    const popover = document.getElementById('chat-tools-popover');
    const btn = document.getElementById('chat-tools-menu-btn');
    if (!popover) return;
    const willOpen = popover.classList.contains('hidden');
    popover.classList.toggle('hidden', !willOpen);
    if (btn) {
        btn.classList.toggle('active', willOpen);
        btn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
    }
}

function closeChatToolsMenu() {
    const popover = document.getElementById('chat-tools-popover');
    const btn = document.getElementById('chat-tools-menu-btn');
    if (popover) popover.classList.add('hidden');
    if (btn) {
        btn.classList.remove('active');
        btn.setAttribute('aria-expanded', 'false');
    }
}

document.addEventListener('click', (event) => {
    const wrap = document.getElementById('chat-tools-menu-wrap');
    const popover = document.getElementById('chat-tools-popover');
    if (!wrap || !popover || popover.classList.contains('hidden')) return;
    if (!wrap.contains(event.target)) {
        closeChatToolsMenu();
    }
});

function clearMusicHistoryAdmin() {
    if (typeof myRole === 'undefined' || myRole !== 'admin') return;
    if (!confirm('Bạn có chắc muốn dọn sạch danh sách lịch sử phát hiển thị? (Dữ liệu cũ vẫn được giữ trong database)')) return;
    if (typeof socket !== 'undefined') {
        socket.emit('adminClearMusicHistory');
    }
}

function toggleSpotifyBarPlay() {
    if (!canCurrentUserSeekVideo()) return;
    const icon = document.getElementById('sp-play-circle-icon');
    if (typeof player !== 'undefined' && player && typeof player.getPlayerState === 'function') {
        try {
            const st = player.getPlayerState();
            if (st === 1) {
                player.pauseVideo();
                if (icon) icon.textContent = 'play_arrow';
                if (typeof socket !== 'undefined') socket.emit('adminPause');
            } else {
                player.playVideo();
                if (icon) icon.textContent = 'pause';
                if (typeof socket !== 'undefined') socket.emit('adminPlay', player.getCurrentTime ? player.getCurrentTime() : 0);
            }
            return;
        } catch (_) {}
    }
}

socket.on('chatCleared', (data) => {
    const chatBox = document.getElementById('chat-box-ui');
    if (chatBox) {
        chatBox.innerHTML = '';
    }
    if (typeof lastChatSenderId !== 'undefined') {
        lastChatSenderId = null;
    }
    if (typeof showToastNotification === 'function') {
        showToastNotification(`🧹 [${data?.clearedBy || 'Admin'}] đã dọn sạch khung chat chung.`);
    }
});

socket.on('musicHistoryCleared', (data) => {
    if (typeof loadHistory === 'function') {
        loadHistory();
    }
    if (typeof showToastNotification === 'function') {
        showToastNotification(`🧹 [${data?.clearedBy || 'Admin'}] đã dọn sạch lịch sử phát.`);
    }
});

function openChatCommandsModal() {
    const modal = document.getElementById('chat-commands-modal');
    const body = document.getElementById('chat-commands-list-body');
    const sub = document.getElementById('chat-commands-role-sub');
    if (!modal || !body) return;

    const isAdminUser = (typeof myRole !== 'undefined' && myRole === 'admin');
    const isPremUser = (typeof isMyAccountPremium !== 'undefined' && isMyAccountPremium) || (typeof myRole !== 'undefined' && myRole === 'premium');
    const roleLabel = isAdminUser
        ? '👑 Quản trị viên (Admin)'
        : (isPremUser ? '⭐ Thành viên Premium' : '👤 Thành viên');

    if (sub) {
        sub.innerHTML = `Quyền hiện tại của bạn: <strong style="color:#87cefa;">${roleLabel}</strong> • Bấm vào lệnh để điền nhanh`;
    }

    const memberCmds = [
        { cmd: '/ai ', label: '/ai <câu hỏi>', desc: 'Hỏi trợ lý AI ngay trong khung chat chung' }
    ];

    const adminCmds = [
        { cmd: '/add ', label: '/add <tên bài / ID>', desc: 'Thêm bài hát vào danh sách phát' },
        { cmd: '/skip', label: '/skip', desc: 'Chuyển sang bài hát tiếp theo' },
        { cmd: '/repeat', label: '/repeat', desc: 'Bật / Tắt chế độ lặp lại bài hát hiện tại' },
        { cmd: '/move ', label: '/move <số 1> <số 2>', desc: 'Đổi vị trí 2 bài hát trong danh sách chờ' },
        { cmd: '/remove ', label: '/remove <số>', desc: 'Xóa bài hát theo số thứ tự khỏi danh sách chờ' },
        { cmd: '/tb ', label: '/tb <nội dung>', desc: 'Gửi thông báo toàn màn hình tới tất cả mọi người' },
        { cmd: '/clear', label: '/clear', desc: 'Dọn sạch khung chat chung (chỉ hiện tin nhắn mới từ sau lệnh này)' }
    ];

    const renderGroup = (title, badgeText, badgeColor, badgeBg, cmds, locked) => `
        <div style="background: rgba(255,255,255,0.04); border: 1px solid rgba(255,255,255,0.09); border-radius: 14px; padding: 12px;">
            <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 10px;">
                <span style="font-size: 13px; font-weight: 700; color: #f8fafc;">${title}</span>
                <span style="font-size: 11px; font-weight: 700; color: ${badgeColor}; background: ${badgeBg}; padding: 3px 9px; border-radius: 999px;">${badgeText}</span>
            </div>
            <div style="display: flex; flex-direction: column; gap: 7px;">
                ${cmds.map(c => `
                    <button type="button" ${locked ? 'disabled' : `onclick="insertChatCommand('${c.cmd}')"`}
                        style="display: flex; align-items: center; justify-content: space-between; gap: 10px; width: 100%; text-align: left; padding: 9px 11px; border-radius: 10px; border: 1px solid rgba(255,255,255,0.08); background: rgba(15,23,42,0.55); color: #e2e8f0; cursor: ${locked ? 'not-allowed' : 'pointer'}; opacity: ${locked ? '0.6' : '1'}; transition: border-color 0.15s, background 0.15s;">
                        <div style="min-width: 0;">
                            <div style="font-family: var(--font-mono, monospace); font-size: 12.5px; font-weight: 700; color: #7dd3fc;">${escapeHtml(c.label)}</div>
                            <div style="font-size: 12px; color: #94a3b8; margin-top: 2px;">${escapeHtml(c.desc)}</div>
                        </div>
                        <span class="material-symbols-outlined" style="font-size: 16px; color: ${locked ? '#64748b' : '#7dd3fc'}; flex-shrink: 0;">${locked ? 'lock' : 'arrow_forward'}</span>
                    </button>
                `).join('')}
            </div>
        </div>
    `;

    body.innerHTML =
        renderGroup('👤 Dành cho Mọi người', 'Tất cả thành viên', '#86efac', 'rgba(34,197,94,0.16)', memberCmds, false) +
        renderGroup(
            '👑 Dành cho Quản trị viên (Admin)',
            isAdminUser ? 'Bạn có quyền dùng' : 'Chỉ Admin',
            isAdminUser ? '#fde047' : '#fca5a5',
            isAdminUser ? 'rgba(250,204,21,0.16)' : 'rgba(239,68,68,0.16)',
            adminCmds,
            !isAdminUser
        );

    if (typeof modal.showModal === 'function') {
        if (!modal.open) modal.showModal();
    } else {
        modal.classList.remove('hidden');
    }
}

function closeChatCommandsModal() {
    const modal = document.getElementById('chat-commands-modal');
    if (!modal) return;
    if (typeof modal.close === 'function' && modal.open) {
        modal.close();
    } else {
        modal.classList.add('hidden');
    }
}

function insertChatCommand(cmdText) {
    closeChatCommandsModal();
    const input = document.getElementById('chat-input');
    if (input) {
        input.value = cmdText;
        input.focus();
    }
}

function sendChat() {
    stopTyping();
    const input = document.getElementById('chat-input');
    if (input.value.trim() !== "") {
        if (currentReply) {
            socket.emit('sendMessage', { type: 'text', text: input.value, replyTo: currentReply });
            cancelReply();
        } else {
            socket.emit('sendMessage', input.value);
        }
        input.value = '';
    }
    hideGifSuggestions();
}

function getTikTokVerifiedBadgeHtml(extraClass = '') {
    return `<span class="tiktok-verified-badge ${extraClass}" title="Xác minh Quản trị viên (Admin Real)"><svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><circle cx="12" cy="12" r="10" fill="#20D5EC"/><path d="M7.5 12L10.5 15L16.5 9" stroke="#ffffff" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/></svg></span>`;
}

function isUserAdmin(userOrRole) {
    if (!userOrRole) return false;
    if (typeof userOrRole === 'string') {
        const str = userOrRole.toLowerCase().trim();
        return str === 'admin' || str.includes('😎');
    }
    if (userOrRole.role === 'admin' || userOrRole.role === 'host') return true;
    if (userOrRole.isAdmin === true) return true;
    const name = String(userOrRole.displayName || userOrRole.username || userOrRole.name || '');
    if (name.includes('😎') || name.toLowerCase() === 'admin') return true;
    return false;
}

function updatePinnedMessageUI(msg) {
    const container = document.getElementById('pinned-message-container');
    if (msg) {
        container.classList.remove('hidden');
        const isAdm = isUserAdmin(msg);
        const badge = isAdm ? getTikTokVerifiedBadgeHtml() : '';
        const cleanName = escapeHtml((msg.name || '').replace(' 😎', '').trim());
        const authorEl = document.getElementById('pin-author');
        if (authorEl) authorEl.innerHTML = `${cleanName}${badge}`;
        document.getElementById('pin-text').innerText = msg.text;
        if (myRole === 'admin') document.getElementById('unpin-btn').classList.remove('hidden');
    } else {
        container.classList.add('hidden');
    }
}

socket.on('updatePinnedMessage', updatePinnedMessageUI);

socket.on('messageDeleted', (msgId) => {
    const el = document.getElementById('msg-' + msgId);
    if (el) {
        const wasLast = el.classList.contains('group-last');
        const prev = el.previousElementSibling;
        el.remove();
        if (wasLast && prev && prev.classList.contains('chat-message')) {
            prev.classList.add('group-last');
        }
    }
});

socket.on('viewersUpdate', (count) => {
    const el = document.getElementById('viewer-count');
    if (el) {
        el.innerHTML = `<span class="material-symbols-outlined" style="font-size:12px; vertical-align:middle; margin-right:2px;">visibility</span> ${count}`;
    }
});

// --- FULLSCREEN ANNOUNCEMENT (/tb) LOGIC ---
let tbTypeInterval = null;
let tbAutoCloseTimeout = null;
let isTbTyping = false;

socket.on('fullscreenNotification', (data) => {
    if (!data || !data.text) return;
    showFullscreenNotification(data.text);
});

function showFullscreenNotification(text) {
    const overlay = document.getElementById('tb-fullscreen-overlay');
    const textEl = document.getElementById('tb-typed-text');
    const cursorEl = document.getElementById('tb-cursor');

    if (!overlay || !textEl) return;

    if (tbTypeInterval) {
        clearInterval(tbTypeInterval);
        tbTypeInterval = null;
    }
    if (tbAutoCloseTimeout) {
        clearTimeout(tbAutoCloseTimeout);
        tbAutoCloseTimeout = null;
    }

    isTbTyping = true;
    overlay.classList.add('typing');

    textEl.textContent = '';
    if (cursorEl) cursorEl.style.display = 'inline';

    overlay.classList.remove('hidden');
    void overlay.offsetWidth;
    overlay.classList.add('active');

    let charIndex = 0;
    const fullText = (text || '').trim();
    const typingSpeed = 85; // ms per character (slower, natural typing pace)

    tbTypeInterval = setInterval(() => {
        if (charIndex <= fullText.length) {
            textEl.textContent = fullText.substring(0, charIndex);
            charIndex++;
        } else {
            clearInterval(tbTypeInterval);
            tbTypeInterval = null;
            isTbTyping = false;
            overlay.classList.remove('typing');

            tbAutoCloseTimeout = setTimeout(() => {
                closeTbNotification(true);
            }, 5000);
        }
    }, typingSpeed);
}

function closeTbNotification(force = false) {
    if (isTbTyping && !force) return;

    if (tbTypeInterval) {
        clearInterval(tbTypeInterval);
        tbTypeInterval = null;
    }
    if (tbAutoCloseTimeout) {
        clearTimeout(tbAutoCloseTimeout);
        tbAutoCloseTimeout = null;
    }
    isTbTyping = false;

    const overlay = document.getElementById('tb-fullscreen-overlay');
    if (overlay) {
        overlay.classList.remove('typing');
        overlay.classList.remove('active');
        setTimeout(() => {
            overlay.classList.add('hidden');
        }, 300);
    }
}

window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        closeTbNotification();
    }
});

let lastChatSenderId = null;
let isLoadingChatHistory = false;

// Generate a consistent color from a string
function stringToColor(str) {
    const colors = ['#e17076', '#7bc862', '#6ec9cb', '#65aadd', '#ee7aae', '#dda15e', '#a695e7', '#e8a752'];
    let hash = 0;
    for (let i = 0; i < (str || '').length; i++) hash = str.charCodeAt(i) + ((hash << 5) - hash);
    return colors[Math.abs(hash) % colors.length];
}

// --- MESSENGER TYPING INDICATOR LOGIC ---
let myTypingTimeout = null;
let isCurrentlyTyping = false;

function notifyTyping() {
    const input = document.getElementById('chat-input');
    if (!input || !socket || !socket.connected) return;

    if (input.value.trim().length > 0) {
        if (!isCurrentlyTyping) {
            isCurrentlyTyping = true;
            socket.emit('userTyping', true);
        }
        clearTimeout(myTypingTimeout);
        myTypingTimeout = setTimeout(() => {
            stopTyping();
        }, 3000);
    } else {
        stopTyping();
    }
}

function stopTyping() {
    if (isCurrentlyTyping) {
        isCurrentlyTyping = false;
        clearTimeout(myTypingTimeout);
        if (socket && socket.connected) {
            socket.emit('userTyping', false);
        }
    }
}

socket.on('typingUsersUpdate', (users) => {
    const otherTypers = (users || []).filter(u => u.id !== socket.id);
    renderTypingIndicator(otherTypers);
});

function renderTypingIndicator(typers) {
    const container = document.getElementById('chat-typing-indicator');
    const avatarEl = document.getElementById('typing-avatar');
    const textEl = document.getElementById('typing-text');
    const chatBox = document.getElementById('chat-box-ui');
    if (!container || !avatarEl || !textEl || !chatBox) return;

    if (!typers || typers.length === 0) {
        container.classList.add('hidden');
        return;
    }

    const wasScrolledToBottom = chatBox.scrollHeight - chatBox.clientHeight <= chatBox.scrollTop + 120;

    const firstUser = typers[0];
    const initial = (firstUser.name || '?').charAt(0).toUpperCase();
    const color = firstUser.nameColor || stringToColor(firstUser.name || '');

    avatarEl.innerText = initial;
    avatarEl.style.background = color;

    if (typers.length === 1) {
        const cleanName = firstUser.name.replace(' 😎', '').trim();
        textEl.innerText = `${cleanName} đang nhập...`;
    } else if (typers.length === 2) {
        const name1 = typers[0].name.replace(' 😎', '').trim();
        const name2 = typers[1].name.replace(' 😎', '').trim();
        textEl.innerText = `${name1} và ${name2} đang nhập...`;
    } else {
        const name1 = typers[0].name.replace(' 😎', '').trim();
        textEl.innerText = `${name1} và ${typers.length - 1} người khác đang nhập...`;
    }

    container.classList.remove('hidden');

    if (wasScrolledToBottom) {
        chatBox.scrollTop = chatBox.scrollHeight;
    }
}

const chatInputEl = document.getElementById('chat-input');
if (chatInputEl) {
    chatInputEl.addEventListener('blur', () => {
        stopTyping();
    });
}

// --- VOICE MESSAGE LOGIC ---
let mediaRecorder = null;
let audioChunks = [];
let voiceRecTimerInterval = null;
let voiceRecSeconds = 0;
let currentVoiceAudio = null;
let currentVoiceId = null;

function formatVoiceDuration(sec) {
    const mins = Math.floor(sec / 60);
    const remainderSecs = Math.floor(sec % 60);
    return `${mins.toString().padStart(2, '0')}:${remainderSecs.toString().padStart(2, '0')}`;
}

let recordedVoiceBlob = null;
let recordedVoiceDuration = 0;

async function toggleVoiceRecording() {
    if (mediaRecorder && mediaRecorder.state === 'recording') {
        finishVoiceRecording();
    } else if (recordedVoiceBlob) {
        sendProcessedVoiceRecording();
    } else {
        await startVoiceRecording();
    }
}

let wasMutedBeforeRecording = false;

async function startVoiceRecording() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        alert('Trình duyệt của bạn không hỗ trợ ghi âm micro!');
        return;
    }

    try {
        const stream = await navigator.mediaDevices.getUserMedia({
            audio: {
                echoCancellation: false,   // Tắt khử tiếng vang để giữ âm thanh chân thật
                noiseSuppression: false,   // Tắt lọc tạp âm môi trường
                autoGainControl: false,    // Tắt tự động điều chỉnh âm lượng
                sampleRate: 48000,
                channelCount: 1
            }
        });
        audioChunks = [];
        recordedVoiceBlob = null;
        recordedVoiceDuration = 0;

        // Tự động Mute nhạc để không bị dính tiếng nhạc vào ghi âm
        if (player && typeof player.isMuted === 'function' && typeof player.mute === 'function') {
            wasMutedBeforeRecording = player.isMuted();
            if (!wasMutedBeforeRecording) {
                player.mute();
            }
        }

        let options = {
            audioBitsPerSecond: 128000
        };
        if (typeof MediaRecorder !== 'undefined') {
            if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) {
                options.mimeType = 'audio/webm;codecs=opus';
            } else if (MediaRecorder.isTypeSupported('audio/ogg;codecs=opus')) {
                options.mimeType = 'audio/ogg;codecs=opus';
            } else if (MediaRecorder.isTypeSupported('audio/mp4')) {
                options.mimeType = 'audio/mp4';
            }
        }

        mediaRecorder = new MediaRecorder(stream, options);

        mediaRecorder.ondataavailable = (e) => {
            if (e.data && e.data.size > 0) {
                audioChunks.push(e.data);
            }
        };

        mediaRecorder.start(100);
        voiceRecSeconds = 0;

        document.getElementById('voice-rec-timer').innerText = '00:00';
        document.getElementById('voice-rec-dot').classList.remove('recorded');
        document.getElementById('voice-rec-wave').classList.remove('paused');
        document.getElementById('voice-effect-select').classList.add('hidden');
        document.getElementById('voice-rec-send-btn').classList.add('hidden');
        document.getElementById('voice-rec-stop-btn').classList.remove('hidden');
        document.getElementById('voice-rec-btn').classList.add('recording');
        document.getElementById('chat-input-wrapper').classList.add('hidden');
        document.getElementById('voice-recording-bar').classList.remove('hidden');

        if (voiceRecTimerInterval) clearInterval(voiceRecTimerInterval);
        voiceRecTimerInterval = setInterval(() => {
            voiceRecSeconds++;
            document.getElementById('voice-rec-timer').innerText = formatVoiceDuration(voiceRecSeconds);
            if (voiceRecSeconds >= 120) {
                finishVoiceRecording();
            }
        }, 1000);

    } catch (err) {
        console.error('Lỗi khi truy cập Microphone:', err);
        alert('Không thể mở micro! Vui lòng cho phép quyền sử dụng micro trên trình duyệt.');
        cleanupVoiceRecordingState();
    }
}

async function applyVoiceEffect(audioBlob, effectType) {
    if (!effectType || effectType === 'normal') {
        return audioBlob;
    }

    try {
        const arrayBuffer = await audioBlob.arrayBuffer();
        const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        const decodedBuffer = await audioCtx.decodeAudioData(arrayBuffer);

        let playbackRate = 1.0;
        if (effectType === 'chipmunk') playbackRate = 1.4;
        if (effectType === 'monster') playbackRate = 0.72;

        const duration = decodedBuffer.duration / playbackRate;
        const sampleRate = decodedBuffer.sampleRate;
        const numberOfChannels = decodedBuffer.numberOfChannels;

        const offlineCtx = new OfflineAudioContext(
            numberOfChannels,
            Math.ceil(duration * sampleRate),
            sampleRate
        );

        const source = offlineCtx.createBufferSource();
        source.buffer = decodedBuffer;
        source.playbackRate.value = playbackRate;

        let lastNode = source;

        if (effectType === 'robot') {
            const osc = offlineCtx.createOscillator();
            osc.type = 'sawtooth';
            osc.frequency.value = 55;
            osc.start(0);

            const oscGain = offlineCtx.createGain();
            oscGain.gain.value = 0.5;

            const modGain = offlineCtx.createGain();
            modGain.gain.value = 0.5;

            osc.connect(oscGain);
            oscGain.connect(modGain.gain);
            source.connect(modGain);
            lastNode = modGain;
        } else if (effectType === 'radio') {
            const highpass = offlineCtx.createBiquadFilter();
            highpass.type = 'highpass';
            highpass.frequency.value = 800;

            const lowpass = offlineCtx.createBiquadFilter();
            lowpass.type = 'lowpass';
            lowpass.frequency.value = 2800;

            const gain = offlineCtx.createGain();
            gain.gain.value = 1.4;

            source.connect(highpass);
            highpass.connect(lowpass);
            lowpass.connect(gain);
            lastNode = gain;
        } else if (effectType === 'cave') {
            const delay = offlineCtx.createDelay();
            delay.delayTime.value = 0.22;

            const feedback = offlineCtx.createGain();
            feedback.gain.value = 0.45;

            const mixGain = offlineCtx.createGain();
            mixGain.gain.value = 0.85;

            source.connect(mixGain);
            source.connect(delay);
            delay.connect(feedback);
            feedback.connect(delay);
            delay.connect(mixGain);

            lastNode = mixGain;
        }

        lastNode.connect(offlineCtx.destination);
        source.start(0);

        const renderedBuffer = await offlineCtx.startRendering();
        return audioBufferToWavBlob(renderedBuffer);
    } catch (err) {
        console.error('Lỗi biến đổi giọng:', err);
        return audioBlob;
    }
}

function audioBufferToWavBlob(buffer) {
    const numChannels = buffer.numberOfChannels;
    const sampleRate = buffer.sampleRate;
    const format = 1;
    const bitDepth = 16;

    let result;
    if (numChannels === 2) {
        const inputL = buffer.getChannelData(0);
        const inputR = buffer.getChannelData(1);
        result = new Float32Array(inputL.length + inputR.length);
        let index = 0, inputIndex = 0;
        while (index < result.length) {
            result[index++] = inputL[inputIndex];
            result[index++] = inputR[inputIndex];
            inputIndex++;
        }
    } else {
        result = buffer.getChannelData(0);
    }

    const dataLength = result.length * 2;
    const bufferLength = 44 + dataLength;
    const arrayBuffer = new ArrayBuffer(bufferLength);
    const view = new DataView(arrayBuffer);

    function writeString(v, offset, str) {
        for (let i = 0; i < str.length; i++) {
            v.setUint8(offset + i, str.charCodeAt(i));
        }
    }

    writeString(view, 0, 'RIFF');
    view.setUint32(4, 36 + dataLength, true);
    writeString(view, 8, 'WAVE');
    writeString(view, 12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, format, true);
    view.setUint16(22, numChannels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * numChannels * 2, true);
    view.setUint16(32, numChannels * 2, true);
    view.setUint16(34, bitDepth, true);
    writeString(view, 36, 'data');
    view.setUint32(40, dataLength, true);

    let offset = 44;
    for (let i = 0; i < result.length; i++, offset += 2) {
        const s = Math.max(-1, Math.min(1, result[i]));
        view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7FFF, true);
    }

    return new Blob([arrayBuffer], { type: 'audio/wav' });
}

let previewAudioPlayer = null;
let currentPreviewObjectUrl = null;

async function toggleVoicePreviewPlay() {
    const playBtn = document.getElementById('voice-rec-play-btn');
    const waveElem = document.getElementById('voice-rec-wave');

    if (previewAudioPlayer && !previewAudioPlayer.paused) {
        stopVoicePreviewPlayback();
        return;
    }

    if (!recordedVoiceBlob) return;

    if (playBtn) playBtn.disabled = true;

    try {
        const effectType = document.getElementById('voice-effect-select')?.value || 'normal';
        const processedBlob = await applyVoiceEffect(recordedVoiceBlob, effectType);

        stopVoicePreviewPlayback();

        currentPreviewObjectUrl = URL.createObjectURL(processedBlob);
        previewAudioPlayer = new Audio(currentPreviewObjectUrl);

        previewAudioPlayer.onended = () => {
            stopVoicePreviewPlayback();
        };

        previewAudioPlayer.onerror = (e) => {
            console.error('Lỗi khi phát thử ghi âm:', e);
            stopVoicePreviewPlayback();
        };

        await previewAudioPlayer.play();

        if (playBtn) {
            playBtn.disabled = false;
            playBtn.innerHTML = '<span class="material-symbols-outlined" style="font-size:18px;">pause</span>';
        }
        if (waveElem) waveElem.classList.remove('paused');
    } catch (err) {
        if (err && err.name !== 'AbortError') {
            console.error('Lỗi nghe thử ghi âm:', err);
        }
        stopVoicePreviewPlayback();
        if (playBtn) playBtn.disabled = false;
    }
}

function stopVoicePreviewPlayback() {
    if (previewAudioPlayer) {
        try {
            previewAudioPlayer.pause();
            previewAudioPlayer.currentTime = 0;
        } catch (e) { }
        previewAudioPlayer = null;
    }
    if (currentPreviewObjectUrl) {
        URL.revokeObjectURL(currentPreviewObjectUrl);
        currentPreviewObjectUrl = null;
    }
    const playBtn = document.getElementById('voice-rec-play-btn');
    if (playBtn) {
        playBtn.disabled = false;
        playBtn.innerHTML = '<span class="material-symbols-outlined" style="font-size:18px;">play_arrow</span>';
    }
    const waveElem = document.getElementById('voice-rec-wave');
    if (waveElem) waveElem.classList.add('paused');
}

function handleVoiceEffectChange() {
    if (previewAudioPlayer && !previewAudioPlayer.paused) {
        toggleVoicePreviewPlay();
    }
}

function finishVoiceRecording() {
    if (!mediaRecorder || mediaRecorder.state !== 'recording') {
        return;
    }

    if (voiceRecTimerInterval) {
        clearInterval(voiceRecTimerInterval);
        voiceRecTimerInterval = null;
    }

    recordedVoiceDuration = voiceRecSeconds;

    mediaRecorder.onstop = () => {
        const stream = mediaRecorder.stream;
        if (stream) {
            stream.getTracks().forEach(track => track.stop());
        }

        if (audioChunks.length > 0 && recordedVoiceDuration > 0) {
            const mimeType = mediaRecorder.mimeType || 'audio/webm';
            recordedVoiceBlob = new Blob(audioChunks, { type: mimeType });

            // Chuyển sang giao diện Nghe thử & Chọn giọng & Gửi
            document.getElementById('voice-rec-dot').classList.add('recorded');
            document.getElementById('voice-rec-wave').classList.add('paused');
            document.getElementById('voice-rec-stop-btn').classList.add('hidden');
            document.getElementById('voice-rec-play-btn').classList.remove('hidden');
            document.getElementById('voice-effect-select').classList.remove('hidden');
            document.getElementById('voice-rec-send-btn').classList.remove('hidden');
        } else {
            alert('Tin nhắn thoại quá ngắn!');
            cleanupVoiceRecordingState();
        }
    };

    mediaRecorder.stop();
}

async function sendProcessedVoiceRecording() {
    if (!recordedVoiceBlob || recordedVoiceDuration <= 0) {
        cleanupVoiceRecordingState();
        return;
    }

    stopVoicePreviewPlayback();

    const sendBtn = document.getElementById('voice-rec-send-btn');
    if (sendBtn) sendBtn.disabled = true;

    const effectType = document.getElementById('voice-effect-select')?.value || 'normal';
    const processedBlob = await applyVoiceEffect(recordedVoiceBlob, effectType);

    let finalDuration = recordedVoiceDuration;
    if (effectType === 'chipmunk') finalDuration = Math.max(1, Math.round(recordedVoiceDuration / 1.4));
    if (effectType === 'monster') finalDuration = Math.max(1, Math.round(recordedVoiceDuration / 0.72));

    const reader = new FileReader();
    reader.onloadend = () => {
        const base64Audio = reader.result;
        if (currentReply) {
            socket.emit('sendMessage', {
                type: 'voice',
                audioUrl: base64Audio,
                duration: finalDuration,
                replyTo: currentReply
            });
            cancelReply();
        } else {
            socket.emit('sendMessage', {
                type: 'voice',
                audioUrl: base64Audio,
                duration: finalDuration
            });
        }
        cleanupVoiceRecordingState();
    };
    reader.readAsDataURL(processedBlob);
}

function cancelVoiceRecording() {
    stopVoicePreviewPlayback();
    if (mediaRecorder && mediaRecorder.state === 'recording') {
        mediaRecorder.onstop = () => {
            const stream = mediaRecorder.stream;
            if (stream) stream.getTracks().forEach(track => track.stop());
            cleanupVoiceRecordingState();
        };
        mediaRecorder.stop();
    } else {
        cleanupVoiceRecordingState();
    }
}

function cleanupVoiceRecordingState() {
    stopVoicePreviewPlayback();

    if (voiceRecTimerInterval) {
        clearInterval(voiceRecTimerInterval);
        voiceRecTimerInterval = null;
    }
    voiceRecSeconds = 0;
    recordedVoiceDuration = 0;
    recordedVoiceBlob = null;
    audioChunks = [];
    mediaRecorder = null;

    // Tự động bật tiếng (unMute) lại trình phát nhạc nếu trước đó nhạc đang phát
    if (player && typeof player.unMute === 'function') {
        if (!wasMutedBeforeRecording) {
            player.unMute();
        }
    }
    wasMutedBeforeRecording = false;

    const sendBtn = document.getElementById('voice-rec-send-btn');
    if (sendBtn) sendBtn.disabled = false;

    const playBtn = document.getElementById('voice-rec-play-btn');
    if (playBtn) playBtn.classList.add('hidden');

    const voiceBtn = document.getElementById('voice-rec-btn');
    if (voiceBtn) voiceBtn.classList.remove('recording');

    const inputWrap = document.getElementById('chat-input-wrapper');
    if (inputWrap) inputWrap.classList.remove('hidden');

    const recBar = document.getElementById('voice-recording-bar');
    if (recBar) recBar.classList.add('hidden');

    const effectSelect = document.getElementById('voice-effect-select');
    if (effectSelect) {
        effectSelect.value = 'normal';
        effectSelect.classList.add('hidden');
    }
}

function triggerMediaUpload() {
    const fileInput = document.getElementById('media-file-input');
    if (fileInput) fileInput.click();
}

function compressImage(file, maxWidth = 1920, maxHeight = 1080, quality = 0.85) {
    return new Promise((resolve) => {
        if (!file.type.startsWith('image/') || file.type.includes('gif')) {
            return resolve(file);
        }
        const img = new Image();
        const reader = new FileReader();
        reader.onload = (e) => {
            img.onload = () => {
                let width = img.width;
                let height = img.height;

                if (width > maxWidth || height > maxHeight) {
                    if (width / height > maxWidth / maxHeight) {
                        height = Math.round((height * maxWidth) / width);
                        width = maxWidth;
                    } else {
                        width = Math.round((width * maxHeight) / height);
                        height = maxHeight;
                    }
                }

                const canvas = document.createElement('canvas');
                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, width, height);

                canvas.toBlob((blob) => {
                    if (!blob) return resolve(file);
                    const compressedFile = new File([blob], file.name, {
                        type: 'image/jpeg',
                        lastModified: Date.now()
                    });
                    resolve(compressedFile);
                }, 'image/jpeg', quality);
            };
            img.onerror = () => resolve(file);
            img.src = e.target.result;
        };
        reader.onerror = () => resolve(file);
        reader.readAsDataURL(file);
    });
}

async function handleMediaFileSelect(event) {
    const originalFile = event.target.files[0];
    if (!originalFile) return;

    const mediaBtn = document.getElementById('media-upload-btn');
    const originalBtnHtml = mediaBtn ? mediaBtn.innerHTML : '';
    if (mediaBtn) {
        mediaBtn.innerHTML = '<span class="material-symbols-outlined spin" style="font-size:20px;">sync</span>';
        mediaBtn.disabled = true;
    }

    try {
        const isVideo = originalFile.type.startsWith('video/');
        const isImage = originalFile.type.startsWith('image/');

        if (!isImage && !isVideo) {
            alert('Chỉ hỗ trợ gửi file Hình ảnh hoặc Video!');
            if (mediaBtn) { mediaBtn.innerHTML = originalBtnHtml; mediaBtn.disabled = false; }
            return;
        }

        if (originalFile.size > 50 * 1024 * 1024) {
            alert('Kích thước file quá lớn (tối đa 50MB)!');
            if (mediaBtn) { mediaBtn.innerHTML = originalBtnHtml; mediaBtn.disabled = false; }
            return;
        }

        // Auto compress high resolution images client-side
        const file = isImage ? await compressImage(originalFile) : originalFile;

        const fileExt = file.name.split('.').pop();
        const fileName = `${Date.now()}_${Math.random().toString(36).substring(2, 7)}.${fileExt}`;
        let publicUrl = '';

        if (typeof supabase !== 'undefined' && supabase.createClient) {
            try {
                const supabaseStorage = supabase.createClient('https://wnioetdrphkdylkoybsu.supabase.co', 'sb_publishable_p0VSduH3epzQVUdvAf2kPQ_aoWk_l1T');
                const { data, error } = await supabaseStorage.storage.from('chat_media').upload(fileName, file, {
                    cacheControl: '3600',
                    upsert: false
                });

                if (!error && data) {
                    const { data: urlData } = supabaseStorage.storage.from('chat_media').getPublicUrl(fileName);
                    publicUrl = urlData ? urlData.publicUrl : '';
                } else {
                    console.warn('Lỗi Supabase Storage Bucket, chuyển sang chế độ nạp trực tiếp:', error ? error.message : '');
                }
            } catch (storageErr) {
                console.warn('Cơ chế Supabase Storage ngoại lệ:', storageErr.message);
            }
        }

        if (!publicUrl) {
            publicUrl = await new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => resolve(reader.result);
                reader.onerror = reject;
                reader.readAsDataURL(file);
            });
        }

        socket.emit('sendMessage', {
            type: isVideo ? 'video' : 'image',
            fileUrl: publicUrl,
            text: isVideo ? '[Video]' : '[Hình ảnh]',
            replyTo: currentReply
        });

        if (currentReply) cancelReply();

    } catch (err) {
        console.error('Lỗi khi xử lý file media:', err);
        alert('Không thể gửi file này!');
    } finally {
        if (mediaBtn) {
            mediaBtn.innerHTML = originalBtnHtml;
            mediaBtn.disabled = false;
        }
        event.target.value = '';
    }
}

let lightboxScale = 1;
let lightboxTranslateX = 0;
let lightboxTranslateY = 0;
let lightboxRotate = 0;
let lightboxFlipH = 1;
let lightboxFlipV = 1;
let isLightboxDragging = false;
let lightboxStartX = 0;
let lightboxStartY = 0;

function updateLightboxTransform() {
    const img = document.getElementById('lightbox-img');
    if (img) {
        img.style.transform = `translate(${lightboxTranslateX}px, ${lightboxTranslateY}px) scale(${lightboxScale}) rotate(${lightboxRotate}deg) scaleX(${lightboxFlipH}) scaleY(${lightboxFlipV})`;
    }
}

function openImageLightbox(imgSrc) {
    const modal = document.getElementById('image-lightbox-modal');
    const img = document.getElementById('lightbox-img');
    if (modal && img) {
        img.src = imgSrc;
        resetLightboxZoom();
        modal.classList.remove('hidden');
        setTimeout(() => { if (window.LiquidGlass) window.LiquidGlass.refresh(); }, 50);
    }
}

function closeImageLightbox() {
    const modal = document.getElementById('image-lightbox-modal');
    if (modal) {
        modal.classList.add('hidden');
        resetLightboxZoom();
    }
}

function zoomLightboxImage(delta) {
    lightboxScale = Math.min(Math.max(0.5, lightboxScale + delta), 5);
    if (lightboxScale === 1) {
        lightboxTranslateX = 0;
        lightboxTranslateY = 0;
    }
    updateLightboxTransform();
}

function rotateLightboxImage(deg) {
    lightboxRotate = (lightboxRotate + deg) % 360;
    updateLightboxTransform();
}

function flipLightboxImage(axis) {
    if (axis === 'h') {
        lightboxFlipH = lightboxFlipH === 1 ? -1 : 1;
    } else if (axis === 'v') {
        lightboxFlipV = lightboxFlipV === 1 ? -1 : 1;
    }
    updateLightboxTransform();
}

function resetLightboxZoom() {
    lightboxScale = 1;
    lightboxTranslateX = 0;
    lightboxTranslateY = 0;
    lightboxRotate = 0;
    lightboxFlipH = 1;
    lightboxFlipV = 1;
    updateLightboxTransform();
}

function handleLightboxWheel(event) {
    event.preventDefault();
    const delta = event.deltaY < 0 ? 0.2 : -0.2;
    zoomLightboxImage(delta);
}

function toggleLightboxDblClick(event) {
    event.preventDefault();
    if (lightboxScale > 1.2) {
        resetLightboxZoom();
    } else {
        lightboxScale = 2.5;
        updateLightboxTransform();
    }
}

function startLightboxDrag(event) {
    if (event.button !== 0) return; // Only left click
    event.preventDefault();
    isLightboxDragging = true;
    lightboxStartX = event.clientX - lightboxTranslateX;
    lightboxStartY = event.clientY - lightboxTranslateY;

    const img = document.getElementById('lightbox-img');
    if (img) img.classList.add('dragging');

    window.addEventListener('mousemove', onLightboxDrag);
    window.addEventListener('mouseup', stopLightboxDrag);
}

function onLightboxDrag(event) {
    if (!isLightboxDragging) return;
    lightboxTranslateX = event.clientX - lightboxStartX;
    lightboxTranslateY = event.clientY - lightboxStartY;
    updateLightboxTransform();
}

function stopLightboxDrag() {
    isLightboxDragging = false;
    const img = document.getElementById('lightbox-img');
    if (img) img.classList.remove('dragging');
    window.removeEventListener('mousemove', onLightboxDrag);
    window.removeEventListener('mouseup', stopLightboxDrag);
}

let currentVoiceData = null;
let wasMutedBeforePlayback = false;

function mutePlayerForPlayback() {
    if (player && typeof player.isMuted === 'function' && typeof player.mute === 'function') {
        if (currentVoiceAudio && !currentVoiceAudio.paused) {
            if (!wasMutedBeforePlayback) {
                wasMutedBeforePlayback = player.isMuted();
            }
            if (!player.isMuted()) {
                player.mute();
            }
        }
    }
}

function restorePlayerAfterPlayback() {
    if (player && typeof player.unMute === 'function') {
        if (!wasMutedBeforePlayback) {
            player.unMute();
        }
    }
    wasMutedBeforePlayback = false;
}

function togglePlayVoice(msgId, audioSrc, totalDuration, event) {
    if (event) event.stopPropagation();

    const playBtn = document.getElementById(`voice-play-btn-${msgId}`);
    const timeEl = document.getElementById(`voice-duration-${msgId}`);
    const barsContainer = document.getElementById(`voice-bars-${msgId}`);

    if (currentVoiceId === msgId && currentVoiceAudio) {
        if (currentVoiceAudio.paused) {
            currentVoiceAudio.play().catch(e => { if (e && e.name !== 'AbortError') console.error(e); });
            mutePlayerForPlayback();
            if (playBtn) playBtn.innerHTML = '<span class="material-symbols-outlined" style="font-size:18px;">pause</span>';
        } else {
            currentVoiceAudio.pause();
            restorePlayerAfterPlayback();
            if (playBtn) playBtn.innerHTML = '<span class="material-symbols-outlined" style="font-size:18px;">play_arrow</span>';
        }
        return;
    }

    stopCurrentVoiceAudio();

    currentVoiceId = msgId;
    currentVoiceData = { msgId, totalDuration };
    currentVoiceAudio = new Audio(audioSrc);

    if (playBtn) playBtn.innerHTML = '<span class="material-symbols-outlined" style="font-size:18px;">pause</span>';

    currentVoiceAudio.ontimeupdate = () => {
        if (currentVoiceAudio && currentVoiceAudio.duration) {
            const currentTime = currentVoiceAudio.currentTime;
            const duration = currentVoiceAudio.duration;
            const pct = currentTime / duration;

            if (timeEl) {
                timeEl.innerText = formatVoiceDuration(currentTime);
            }

            if (barsContainer) {
                const bars = barsContainer.querySelectorAll('span');
                const totalBars = bars.length;
                const playedCount = Math.round(pct * totalBars);
                bars.forEach((bar, idx) => {
                    if (idx < playedCount && pct > 0) {
                        bar.classList.add('played');
                    } else {
                        bar.classList.remove('played');
                    }
                });
            }
        }
    };

    currentVoiceAudio.onended = () => {
        stopCurrentVoiceAudio();
    };

    currentVoiceAudio.onerror = () => {
        alert('Không thể phát tin nhắn thoại này!');
        stopCurrentVoiceAudio();
    };

    currentVoiceAudio.play().then(() => {
        mutePlayerForPlayback();
    }).catch(err => {
        if (err && err.name !== 'AbortError') {
            console.error('Audio play error:', err);
        }
        stopCurrentVoiceAudio();
    });
}

function stopCurrentVoiceAudio() {
    if (currentVoiceAudio) {
        currentVoiceAudio.pause();
        currentVoiceAudio = null;
    }
    restorePlayerAfterPlayback();

    if (currentVoiceId && currentVoiceData) {
        const btn = document.getElementById(`voice-play-btn-${currentVoiceId}`);
        const timeEl = document.getElementById(`voice-duration-${currentVoiceId}`);
        const barsContainer = document.getElementById(`voice-bars-${currentVoiceId}`);

        if (btn) btn.innerHTML = '<span class="material-symbols-outlined" style="font-size:18px;">play_arrow</span>';
        if (timeEl) timeEl.innerText = formatVoiceDuration(currentVoiceData.totalDuration || 0);
        if (barsContainer) {
            barsContainer.querySelectorAll('span').forEach(b => b.classList.remove('played'));
        }
    }
    currentVoiceId = null;
    currentVoiceData = null;
}

function seekVoiceAudio(msgId, event) {
    if (currentVoiceId === msgId && currentVoiceAudio && currentVoiceAudio.duration) {
        const rect = event.currentTarget.getBoundingClientRect();
        const clickX = event.clientX - rect.left;
        const pct = Math.max(0, Math.min(1, clickX / rect.width));
        currentVoiceAudio.currentTime = pct * currentVoiceAudio.duration;
    }
}

function showToastNotification(text) {
    let toastContainer = document.getElementById('toast-container');
    if (!toastContainer) {
        toastContainer = document.createElement('div');
        toastContainer.id = 'toast-container';
        document.body.appendChild(toastContainer);
    }

    // Limit max toasts to 3 to avoid screen clutter
    const activeToasts = toastContainer.querySelectorAll('.toast-notification:not(.hide)');
    if (activeToasts.length >= 3) {
        const oldest = activeToasts[0];
        oldest.classList.add('hide');
        setTimeout(() => oldest.remove(), 250);
    }

    const toast = document.createElement('div');
    toast.className = 'toast-notification';

    let iconHtml = '<span class="material-symbols-outlined" style="color:#4dabf7;">info</span>';
    const textLower = text.toLowerCase();

    if (textLower.includes('chuyển bài') || textLower.includes('đang phát')) {
        iconHtml = '<span class="material-symbols-outlined" style="color:#a9e34b;">skip_next</span>';
    } else if (textLower.includes('thêm') || textLower.includes('danh sách')) {
        iconHtml = '<span class="material-symbols-outlined" style="color:#38d9a9;">queue_music</span>';
    } else if (textLower.includes('admin') || text.includes('👑')) {
        iconHtml = '<span class="material-symbols-outlined" style="color:#fbbc04;">workspace_premium</span>';
    } else if (textLower.includes('rời') || text.includes('🏃')) {
        iconHtml = '<span class="material-symbols-outlined" style="color:#ff6b6b;">logout</span>';
    } else if (textLower.includes('tham gia') || text.includes('👋') || textLower.includes('chào mừng')) {
        iconHtml = '<span class="material-symbols-outlined" style="color:#51cf66;">login</span>';
    }

    const cleanText = text.replace(/\[(.*?)\]/g, '$1').replace(/\*\*(.*?)\*\*/g, '$1');

    toast.innerHTML = `
        <div class="toast-icon">${iconHtml}</div>
        <div class="toast-content">${escapeHtml(cleanText)}</div>
    `;

    toastContainer.appendChild(toast);

    setTimeout(() => {
        if (toast.parentNode) {
            toast.classList.add('hide');
            setTimeout(() => toast.remove(), 300);
        }
    }, 3500);
}

socket.on('newMessage', (data) => {
    if (!data) return;
    if (data.id && document.getElementById('msg-' + data.id)) return;

    const isSystem = data.role === 'system';

    // Divert ALL system notifications (join/leave/admin/music change/queue/game sys) to toast instead of chat box
    if (isSystem && data.text) {
        showToastNotification(data.text);
        return;
    }

    const chatBox = document.getElementById('chat-box-ui');
    const isAdminMsg = isUserAdmin(data);
    const myUid = currentUserId || localStorage.getItem('musiclive_user_id') || '';
    // Prioritize userId (stable Supabase user ID) for own-message detection.
    // Fall back to senderId (socket.id) only for the current session.
    // Never rely on display name matching — it causes misidentification when names collide.
    const isOwn = !isSystem && (
        (data.userId && myUid && String(data.userId) === String(myUid)) ||
        (!data.userId && (data.senderId === socket.id))
    );
    const senderKey = isSystem ? '__system__' : (isOwn ? 'own_user' : (data.userId || data.senderId || data.name || ''));

    // Grouping: check if same sender as last message
    const isGrouped = lastChatSenderId === senderKey && !isSystem;
    lastChatSenderId = senderKey;

    const isMediaOnly = Boolean(data.gifUrl || data.type === 'image' || data.type === 'video' || data.fileUrl);

    // Build classes
    let msgClass = 'chat-message';
    if (isSystem) msgClass += ' system-msg';
    if (isAdminMsg) msgClass += ' admin-msg';
    if (isOwn) msgClass += ' own-msg';
    if (isMediaOnly) msgClass += ' media-only-msg';
    if (data.replyTo) msgClass += ' has-reply';
    if (isGrouped) msgClass += ' grouped';
    if (!isGrouped) msgClass += ' group-first';

    // Update previous sibling's grouping for rounded corners and avatar
    const prevMsg = chatBox.querySelector(':scope > .chat-message:last-of-type') || chatBox.lastElementChild;
    if (prevMsg && isGrouped) {
        prevMsg.classList.remove('group-last');
    }
    // Mark this message as potentially the last in its group
    msgClass += ' group-last';

    // Actions menu
    let actionsHtml = '';
    if (!isSystem) {
        const safeName = (data.name || '').replace(/'/g, "\\'").replace(/"/g, "&quot;");
        const safeText = (data.type === 'voice' ? '🎤 [Tin nhắn thoại]' : (data.text || '')).replace(/'/g, "\\'").replace(/"/g, "&quot;");
        let adminBtns = '';
        if (myRole === 'admin') {
            adminBtns = `
                        <button class="action-menu-item" onclick="pinMessage('${safeName}', '${safeText}'); closeChatActionsMenu()"><span class="material-symbols-outlined" style="font-size:16px;">push_pin</span> Ghim</button>
                        <button class="action-menu-item" style="color: #ff6b6b;" onclick="deleteMessage('${data.id}'); closeChatActionsMenu()"><span class="material-symbols-outlined" style="font-size:16px;">delete</span> Xóa</button>
                    `;
        }
        actionsHtml = `<div class="chat-actions">
                    <button class="chat-actions-btn" onclick="toggleChatActionsMenu(event)"><span class="material-symbols-outlined" style="font-size:16px;">more_vert</span></button>
                    <div class="chat-actions-menu">
                        <button class="action-menu-item" onclick="setReply('${data.id}', '${safeName}', '${safeText}'); closeChatActionsMenu()"><span class="material-symbols-outlined" style="font-size:16px;">reply</span> Trả lời</button>
                        ${adminBtns}
                    </div>
                </div>`;
    }

    const isScrolledToBottom = chatBox.scrollHeight - chatBox.clientHeight <= chatBox.scrollTop + 150;
    const shouldScroll = isScrolledToBottom || isOwn;

    // Content
    let contentHtml = '';
    if (data.type === 'image' || (data.fileUrl && data.type !== 'video')) {
        contentHtml = `<img class="chat-media-img" src="${escapeHtml(data.fileUrl || data.gifUrl)}" alt="Hình ảnh" loading="lazy" style="max-width:260px; max-height:300px; border-radius:14px; margin-top:4px; display:block; cursor:pointer; object-fit:cover;" onclick="openImageLightbox(this.src)" onload="if(${shouldScroll}) { const cb = document.getElementById('chat-box-ui'); cb.scrollTop = cb.scrollHeight; }">`;
    } else if (data.type === 'video' || (data.fileUrl && data.type === 'video')) {
        contentHtml = `<video class="chat-media-video" src="${escapeHtml(data.fileUrl)}" controls style="max-width:260px; max-height:300px; border-radius:14px; margin-top:4px; display:block;" onloadeddata="if(${shouldScroll}) { const cb = document.getElementById('chat-box-ui'); cb.scrollTop = cb.scrollHeight; }"></video>`;
    } else if (data.gifUrl) {
        contentHtml = `<img class="chat-gif" src="${escapeHtml(data.gifUrl)}" alt="GIF" loading="lazy" style="cursor:pointer;" onclick="openImageLightbox(this.src)" onload="if(${shouldScroll}) { const cb = document.getElementById('chat-box-ui'); cb.scrollTop = cb.scrollHeight; }">`;
    } else if (data.type === 'voice' || data.audioUrl) {
        const durationSec = data.duration || 0;
        const formattedDur = formatVoiceDuration(durationSec);
        const safeAudioUrl = escapeHtml(data.audioUrl);
        contentHtml = `
            <div class="messenger-voice-player" id="voice-player-${data.id}" data-src="${safeAudioUrl}">
                <button class="messenger-play-btn" id="voice-play-btn-${data.id}" onclick="togglePlayVoice('${data.id}', '${safeAudioUrl}', ${durationSec}, event)" title="Phát/Tạm dừng">
                    <span class="material-symbols-outlined" style="font-size:18px;">play_arrow</span>
                </button>
                <div class="messenger-voice-waveform" onclick="seekVoiceAudio('${data.id}', event)" title="Bấm để chuyển thời gian">
                    <div class="messenger-voice-bars" id="voice-bars-${data.id}">
                        <span style="height: 40%;"></span>
                        <span style="height: 70%;"></span>
                        <span style="height: 45%;"></span>
                        <span style="height: 90%;"></span>
                        <span style="height: 100%;"></span>
                        <span style="height: 60%;"></span>
                        <span style="height: 80%;"></span>
                        <span style="height: 50%;"></span>
                        <span style="height: 95%;"></span>
                        <span style="height: 70%;"></span>
                        <span style="height: 40%;"></span>
                        <span style="height: 65%;"></span>
                    </div>
                </div>
                <span class="messenger-voice-time" id="voice-duration-${data.id}">${formattedDur}</span>
            </div>
        `;
    } else if (data.type === 'dedication') {
        const themeClass = ['ice', 'star', 'fire', 'sakura'].includes(data.theme) ? data.theme : 'ice';
        const songHtml = data.songTitle ? `<div class="chat-ded-song"><span class="material-symbols-outlined" style="font-size:14px;">music_note</span><span>${escapeHtml(data.songTitle)}</span></div>` : '';
        contentHtml = `
            <div class="chat-dedication-card theme-${themeClass}">
                <div class="chat-ded-badge">💌 LỜI CHÚC TRỰC TIẾP</div>
                <div class="chat-ded-text">${escapeHtml(data.text || '')}</div>
                ${songHtml}
            </div>
        `;
    } else if (data.type === 'poll' && data.pollData) {
        contentHtml = typeof buildPollCardHtml === 'function' ? buildPollCardHtml(data.pollData) : `<span class="chat-text">${escapeHtml(data.text || '')}</span>`;
    } else if (data.type === 'song_card' && data.songCard) {
        const sc = data.songCard;
        const thumbUrl = sc.videoId ? `https://img.youtube.com/vi/${escapeHtml(sc.videoId)}/mqdefault.jpg` : '/assets/images/background-chat.jpeg';
        const safeTheme = ['midnight', 'vinyl', 'aurora'].includes(sc.theme) ? sc.theme : 'midnight';
        contentHtml = `
            <div class="chat-song-card theme-${safeTheme}">
                <div class="chat-sc-top">
                    <img src="${thumbUrl}" alt="cover" class="chat-sc-thumb" referrerpolicy="no-referrer">
                    <div class="chat-sc-meta">
                        <span class="chat-sc-badge">📸 THẺ BÀI HÁT • 2937.ML</span>
                        <div class="chat-sc-title">${escapeHtml(sc.songTitle || '2937.ML Live')}</div>
                    </div>
                </div>
                <blockquote class="chat-sc-quote">“${escapeHtml(sc.quote || '')}”</blockquote>
                <div class="chat-sc-footer">
                    <span>Chia sẻ bởi <strong>${escapeHtml(sc.listenerName || 'Thành viên')}</strong></span>
                </div>
            </div>
        `;
    } else {
        let safeText = escapeHtml(data.text || '');
        if (isSystem) {
            safeText = safeText
                .replace(/✅/g, '<span class="material-symbols-outlined" style="font-size:15px; vertical-align:text-bottom; margin-right:2px;">check_circle</span>')
                .replace(/⏭️/g, '<span class="material-symbols-outlined" style="font-size:15px; vertical-align:text-bottom; margin-right:2px;">skip_next</span>')
                .replace(/🔁/g, '<span class="material-symbols-outlined" style="font-size:15px; vertical-align:text-bottom; margin-right:2px;">repeat</span>')
                .replace(/🔄/g, '<span class="material-symbols-outlined" style="font-size:15px; vertical-align:text-bottom; margin-right:2px;">sync_alt</span>')
                .replace(/🗑️/g, '<span class="material-symbols-outlined" style="font-size:15px; vertical-align:text-bottom; margin-right:2px;">delete</span>')
                .replace(/❌/g, '<span class="material-symbols-outlined" style="font-size:15px; vertical-align:text-bottom; margin-right:2px;">error</span>');
            safeText = safeText.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
            safeText = safeText.replace(/\n/g, '<br>');
        }
        contentHtml = `<span class="chat-text">${safeText}</span>`;
    }

    // Author name & color
    let authorStyle = '';
    let finalName = data.name || '';
    if (isSystem) {
        finalName = finalName.replace(/🎵/g, '<span class="material-symbols-outlined" style="font-size:14px; vertical-align:text-bottom;">smart_toy</span>');
    }
    if (!isSystem && data.nameColor) {
        authorStyle = `style="color: ${escapeHtml(data.nameColor)}"`;
    }

    const isVipMsg = Boolean(data.isPremium || data.role === 'premium' || isAdminMsg);
    const vipCrownHtml = (!isAdminMsg && isVipMsg) ? '<span class="chat-vip-badge" title="Thành viên Premium">👑 VIP</span>' : '';
    const verifiedBadge = isAdminMsg ? getTikTokVerifiedBadgeHtml() : vipCrownHtml;
    const cleanDisplayName = escapeHtml((data.name || '').replace(' 😎', '').trim());

    // Reply quote & Author label text
    let replyHtml = '';
    let authorTextHtml = isSystem ? finalName : `${cleanDisplayName}${verifiedBadge}`;

    if (data.replyTo) {
        const cleanSender = (data.name || 'Ẩn danh').replace(' 😎', '').trim();
        const cleanTarget = (data.replyTo.name || 'Ẩn danh').replace(' 😎', '').trim();
        const cleanMyName = (myUsername || '').replace(' 😎', '').trim();

        const isSenderMe = isOwn || (cleanMyName && cleanSender.toLowerCase() === cleanMyName.toLowerCase());
        const isTargetMe = cleanMyName && cleanTarget.toLowerCase() === cleanMyName.toLowerCase();
        const isSamePerson = cleanSender.toLowerCase() === cleanTarget.toLowerCase();

        const senderBadge = isUserAdmin(data) ? getTikTokVerifiedBadgeHtml() : '';
        const targetBadge = isUserAdmin(data.replyTo) ? getTikTokVerifiedBadgeHtml() : '';

        const safeSenderDisplay = isSenderMe ? 'Bạn' : escapeHtml(cleanSender);
        const safeTargetDisplay = isTargetMe ? 'bạn' : escapeHtml(cleanTarget);
        const safeReplyText = escapeHtml(data.replyTo.text || '');

        if (!isSystem) {
            if (isSamePerson) {
                authorTextHtml = `<strong>${safeSenderDisplay}</strong>${senderBadge} đã phản hồi chính mình`;
            } else if (isTargetMe) {
                authorTextHtml = `<strong>${safeSenderDisplay}</strong>${senderBadge} đã phản hồi <strong>bạn</strong>`;
            } else {
                authorTextHtml = `<strong>${safeSenderDisplay}</strong>${senderBadge} đã phản hồi <strong>${safeTargetDisplay}</strong>${targetBadge}`;
            }
        }

        replyHtml = `<div class="chat-reply-quote" onclick="document.getElementById('msg-${data.replyTo.id}')?.scrollIntoView({behavior: 'smooth', block: 'center'})">
                    ${safeReplyText}
                </div>`;
    }

    // Avatar (only for other people, image if available, otherwise first letter of name)
    const avatarInitial = (data.name || '?').charAt(0).toUpperCase();
    const avatarColor = data.nameColor || stringToColor(data.name || '');
    const avatarHtml = isSystem ? '' : (
        data.avatarUrl
            ? `<img class="chat-avatar chat-avatar-img" referrerpolicy="no-referrer" src="${escapeHtml(data.avatarUrl)}" alt="${avatarInitial}" onerror="if(!this.dataset.p && !this.src.startsWith('/') && !this.src.startsWith('data:')){this.dataset.p='1'; this.src='/api/avatar-proxy?url=' + encodeURIComponent('${escapeHtml(data.avatarUrl)}');}else{this.outerHTML='<div class=\\'chat-avatar\\' style=\\'background:${escapeHtml(avatarColor)}\\'>${avatarInitial}</div>';}">`
            : `<div class="chat-avatar" style="background:${escapeHtml(avatarColor)}">${avatarInitial}</div>`
    );

    // Author label (above bubble / reply quote)
    const authorHtml = isSystem ? '' : `<span class="chat-author" ${authorStyle}>${authorTextHtml}</span>`;

    // Build the full message — reply quote sits ABOVE the bubble (Messenger style)
    const msgHtml = `<div class="${msgClass}" id="msg-${data.id}">
                ${avatarHtml}
                <div class="chat-bubble-wrap">
                    ${authorHtml}
                    ${replyHtml}
                    <div class="chat-bubble">
                        ${contentHtml}
                    </div>
                </div>
                ${actionsHtml}
            </div>`;

    chatBox.insertAdjacentHTML('beforeend', msgHtml);

    if (shouldScroll) {
        chatBox.scrollTop = chatBox.scrollHeight;
        setTimeout(() => {
            chatBox.scrollTop = chatBox.scrollHeight;
        }, 100);
    }

    if (!isOwn && !isSystem && !data.isHistory && !isLoadingChatHistory) {
        playChatSound();
        if (!chatBubbleOpen && window.innerWidth < 900) {
            unreadCount++;
            updateChatBadge();
        }
    }
});

function toggleChatActionsMenu(e) {
    e.stopPropagation();
    const btn = e.currentTarget;
    const actionsWrap = btn.closest('.chat-actions');
    const menu = btn.parentElement.querySelector('.chat-actions-menu');
    const wasOpen = menu && menu.classList.contains('open');

    // Close all open menus first
    closeChatActionsMenu();

    if (!wasOpen && menu) {
        menu.classList.add('open');
        if (actionsWrap) actionsWrap.classList.add('active');

        // Position using fixed coords from button
        const rect = btn.getBoundingClientRect();
        const isOwn = btn.closest('.chat-message')?.classList.contains('own-msg');
        const menuHeight = 120; // approximate

        // Vertical: below button, or above if near bottom
        if (rect.bottom + menuHeight > window.innerHeight) {
            menu.style.top = (rect.top - menuHeight) + 'px';
        } else {
            menu.style.top = (rect.bottom + 4) + 'px';
        }

        // Horizontal: align to button edge
        if (isOwn) {
            menu.style.right = (window.innerWidth - rect.right) + 'px';
            menu.style.left = 'auto';
        } else {
            menu.style.left = rect.left + 'px';
            menu.style.right = 'auto';
        }
    }
}

function closeChatActionsMenu() {
    document.querySelectorAll('.chat-actions-menu.open').forEach(m => {
        m.classList.remove('open');
        m.style.top = '';
        m.style.left = '';
        m.style.right = '';
    });
    document.querySelectorAll('.chat-actions.active').forEach(a => {
        a.classList.remove('active');
    });
}

// Close menu when clicking anywhere outside
document.addEventListener('click', (e) => {
    if (!e.target.closest('.chat-actions-menu') && !e.target.closest('.chat-actions-btn')) {
        closeChatActionsMenu();
    }
});

function pinMessage(name, text) { socket.emit('adminPinMessage', { name, text }); }
function unpinMessage() { socket.emit('adminUnpinMessage'); }
function deleteMessage(id) { socket.emit('adminDeleteMessage', id); }
function removeSong(index) { socket.emit('adminRemoveSong', index); }


function extractVideoID(url) {
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
    const match = url.match(regExp);
    return (match && match[2].length === 11) ? match[2] : url;
}

function onYouTubeIframeAPIReady() {
    isYoutubeApiLoaded = true;
    createPlayer();
}

function createPlayer() {
    if (window.YT && window.YT.Player) isYoutubeApiLoaded = true;
    if (player || !isYoutubeApiLoaded || myRole === '') return;

    player = new YT.Player('youtube-player', {
        height: '100%', width: '100%', videoId: initialVideoId || '4jjOH2FR6-E',
        playerVars: { 'controls': 1, 'disablekb': 1, 'origin': window.location.origin, 'rel': 0 },
        events: {
            'onReady': () => {
                isPlayerReady = true;
                const initialVol = getSavedVolume();
                try {
                    if (typeof player.setVolume === 'function') player.setVolume(initialVol);
                    if (initialVol === 0 && typeof player.mute === 'function') player.mute();
                } catch (e) { }
                document.getElementById('status').innerText = "Trạng thái: Đang phát trực tiếp 🟢";
                if (pendingVideoId) {
                    if (window.pendingCueOnly && typeof player.cueVideoById === 'function') {
                        player.cueVideoById(pendingVideoId);
                    } else if (typeof player.loadVideoById === 'function') {
                        player.loadVideoById(pendingVideoId);
                        setTimeout(() => socket.emit('requestSync'), 1000);
                    }
                    pendingVideoId = null;
                } else if (initialVideoId && !window.pendingCueOnly) {
                    setTimeout(() => socket.emit('requestSync'), 1000);
                }
            },
            'onStateChange': (e) => {
                if (e.data == YT.PlayerState.PLAYING) {
                    try {
                        const videoData = player.getVideoData();
                        if (videoData && videoData.title) {
                            if (document.title !== videoData.title) {
                                document.title = videoData.title;
                                document.getElementById('welcome-title').innerText = videoData.title;
                            }
                        }
                    } catch (err) { }
                }
                if (myRole === 'admin' || myRole === 'premium') {
                    if (window.ignoreNextStateChange && (Date.now() - window.lastSyncTime < 1500)) {
                        return;
                    }
                    if (e.data == YT.PlayerState.PLAYING) socket.emit('adminPlay', player.getCurrentTime());
                    if (e.data == YT.PlayerState.PAUSED) socket.emit('adminPause');
                    if (myRole === 'admin' && e.data == YT.PlayerState.ENDED) socket.emit('videoEnded', window.currentVideoId);
                }
            }
        }
    });
}

function getSavedVolume() {
    try {
        const saved = localStorage.getItem('musiclive_saved_volume');
        if (saved !== null && saved !== '' && !isNaN(saved)) {
            return Math.min(100, Math.max(0, parseInt(saved, 10)));
        }
    } catch (e) {}
    return 50;
}

function initSavedVolume() {
    const vol = getSavedVolume();
    const slider = document.getElementById('volume-slider');
    if (slider) slider.value = vol;
    const icon = document.getElementById('volume-icon');
    if (icon) {
        if (vol === 0) icon.innerText = 'volume_off';
        else if (vol < 50) icon.innerText = 'volume_down';
        else icon.innerText = 'volume_up';
    }
    if (vol === 0) {
        isVideoMuted = true;
        try {
            const last = localStorage.getItem('musiclive_last_volume');
            if (last && !isNaN(last)) lastVolume = parseInt(last, 10);
        } catch (e) {}
    } else {
        isVideoMuted = false;
        lastVolume = vol;
    }
}

function changeVolume(val) {
    val = parseInt(val, 10);
    if (isNaN(val)) val = 50;
    val = Math.min(100, Math.max(0, val));

    if (player && typeof player.setVolume === 'function') {
        try {
            player.setVolume(val);
            if (val > 0 && typeof player.unMute === 'function' && player.isMuted()) {
                player.unMute();
            }
        } catch (e) {}
    }
    const icon = document.getElementById('volume-icon');
    if (icon) {
        if (val === 0) icon.innerText = 'volume_off';
        else if (val < 50) icon.innerText = 'volume_down';
        else icon.innerText = 'volume_up';
    }
    if (val > 0) {
        isVideoMuted = false;
        lastVolume = val;
        try {
            localStorage.setItem('musiclive_saved_volume', val);
            localStorage.setItem('musiclive_last_volume', val);
        } catch (e) {}
    } else {
        isVideoMuted = true;
        try {
            localStorage.setItem('musiclive_saved_volume', 0);
        } catch (e) {}
    }
}

let isVideoMuted = false;
let lastVolume = 50;
function toggleVideoMute() {
    const slider = document.getElementById('volume-slider');
    if (!slider) return;
    if (isVideoMuted) {
        isVideoMuted = false;
        let vol = lastVolume > 0 ? lastVolume : 50;
        try {
            const savedLast = localStorage.getItem('musiclive_last_volume');
            if (savedLast && !isNaN(savedLast) && parseInt(savedLast, 10) > 0) {
                vol = parseInt(savedLast, 10);
            }
        } catch (e) {}
        slider.value = vol;
        changeVolume(vol);
    } else {
        const cur = parseInt(slider.value, 10);
        lastVolume = cur > 0 ? cur : (getSavedVolume() || 50);
        try {
            localStorage.setItem('musiclive_last_volume', lastVolume);
        } catch (e) {}
        isVideoMuted = true;
        slider.value = 0;
        changeVolume(0);
    }
}

// Tự động khôi phục âm lượng đã lưu
initSavedVolume();
document.addEventListener('DOMContentLoaded', initSavedVolume);

function addSong() {
    const input = document.getElementById('song-input');
    const btn = document.querySelector('.btn-add-search') || document.querySelector('.btn-add');
    const suggestionsDropdown = document.getElementById('search-suggestions');
    if (suggestionsDropdown) suggestionsDropdown.classList.add('hidden');

    if (input && input.value) {
        let originalHtml = '';
        if (btn) {
            originalHtml = btn.innerHTML;
            btn.innerHTML = '<span class="material-symbols-outlined" style="font-size:18px; animation: spin 1s linear infinite;">sync</span>';
            btn.disabled = true;
        }
        input.disabled = true;

        socket.emit('addSong', extractVideoID(input.value), (res) => {
            if (btn) {
                btn.innerHTML = originalHtml;
                btn.disabled = false;
            }
            input.disabled = false;
            if (res && res.success) {
                input.value = '';
            } else {
                showToastNotification('⚠️ ' + (res && res.message ? res.message : "Không tìm thấy bài hát hoặc có lỗi xảy ra!"));
            }
        });
    }
}

function performSearchTrigger() {
    const input = document.getElementById('song-input');
    const suggestionsDropdown = document.getElementById('search-suggestions');
    const btn = document.querySelector('.btn-add-search') || document.querySelector('.btn-add');
    if (!input) return;

    const query = input.value.trim();
    if (!query) {
        input.focus();
        return;
    }

    // If input is a direct YouTube video URL, add directly
    if (/^(https?:\/\/)?(www\.)?(youtube\.com|youtu\.be)\/.+$/.test(query)) {
        addSong();
        return;
    }

    // Immediately fetch & display search suggestions on button click/Enter
    clearTimeout(searchDebounceTimer);
    let originalHtml = '';
    if (btn) {
        originalHtml = btn.innerHTML;
        btn.innerHTML = '<span class="material-symbols-outlined" style="font-size:18px; animation: spin 1s linear infinite;">sync</span>';
        btn.disabled = true;
    }

    const requestId = ++latestSearchRequestId;
    isHoveringSuggestions = false;

    socket.emit('searchSuggestions', query, (videos) => {
        if (btn) {
            btn.innerHTML = originalHtml;
            btn.disabled = false;
        }

        if (requestId !== latestSearchRequestId) return;

        if (!videos || !videos.length) {
            showToastNotification(`⚠️ Không tìm thấy gợi ý nào cho "${query}"`);
            if (suggestionsDropdown) {
                suggestionsDropdown.innerHTML = '';
                suggestionsDropdown.classList.add('hidden');
            }
            return;
        }

        if (suggestionsDropdown) {
            suggestionsDropdown.innerHTML = videos.map(v => `
                <div class="search-suggestion-item" onclick="addSuggestedSong('${v.id}')">
                    <img src="${escapeHtml(v.thumbnail)}" class="search-suggestion-thumb" alt="thumbnail" onerror="this.onerror=null; this.src='/assets/images/music-placeholder.png';">
                    <div class="search-suggestion-info">
                        <div class="search-suggestion-title" title="${escapeHtml(v.title)}">${escapeHtml(v.title)}</div>
                        <div class="search-suggestion-meta">${escapeHtml(v.author)} ${v.timestamp ? '• ' + escapeHtml(v.timestamp) : ''}</div>
                    </div>
                    <button class="search-suggestion-add-btn" onclick="event.stopPropagation(); addSuggestedSong('${v.id}')">
                        <span class="material-symbols-outlined" style="font-size:14px;">add</span> Thêm
                    </button>
                </div>
            `).join('');

            suggestionsDropdown.classList.remove('hidden');
        }
    });
}

function openMobileSearch() {
    const overlay = document.getElementById('mobile-search-overlay');
    const input = document.getElementById('mobile-song-input');
    if (overlay) {
        overlay.classList.remove('hidden');
        if (input) {
            setTimeout(() => input.focus(), 50);
            if (input.value.trim().length >= 2) {
                performMobileSearchTrigger();
            }
        }
    }
}

function closeMobileSearch() {
    const overlay = document.getElementById('mobile-search-overlay');
    const suggestions = document.getElementById('mobile-search-suggestions');
    if (overlay) overlay.classList.add('hidden');
    if (suggestions) suggestions.classList.add('hidden');
}

function performMobileSearchTrigger() {
    const input = document.getElementById('mobile-song-input');
    const suggestionsDropdown = document.getElementById('mobile-search-suggestions');
    if (!input) return;

    const query = input.value.trim();
    if (!query) {
        input.focus();
        return;
    }

    if (/^(https?:\/\/)?(www\.)?(youtube\.com|youtu\.be)\/.+$/.test(query)) {
        socket.emit('addSong', extractVideoID(query), (res) => {
            if (res && res.success) {
                input.value = '';
                showToastNotification('✅ Đã thêm bài hát vào hàng đợi!');
                closeMobileSearch();
            } else {
                showToastNotification('⚠️ ' + (res && res.message ? res.message : "Không tìm thấy bài hát!"));
            }
        });
        return;
    }

    clearTimeout(searchDebounceTimer);
    const requestId = ++latestSearchRequestId;

    socket.emit('searchSuggestions', query, (videos) => {
        if (requestId !== latestSearchRequestId) return;

        if (!videos || !videos.length) {
            showToastNotification(`⚠️ Không tìm thấy gợi ý nào cho "${query}"`);
            if (suggestionsDropdown) {
                suggestionsDropdown.innerHTML = '';
                suggestionsDropdown.classList.add('hidden');
            }
            return;
        }

        if (suggestionsDropdown) {
            suggestionsDropdown.innerHTML = videos.map(v => `
                <div class="search-suggestion-item" onclick="addSuggestedSong('${v.id}')">
                    <img src="${escapeHtml(v.thumbnail)}" class="search-suggestion-thumb" alt="thumbnail" onerror="this.onerror=null; this.src='/assets/images/music-placeholder.png';">
                    <div class="search-suggestion-info">
                        <div class="search-suggestion-title" title="${escapeHtml(v.title)}">${escapeHtml(v.title)}</div>
                        <div class="search-suggestion-meta">${escapeHtml(v.author)} ${v.timestamp ? '• ' + escapeHtml(v.timestamp) : ''}</div>
                    </div>
                    <button class="search-suggestion-add-btn" onclick="event.stopPropagation(); addSuggestedSong('${v.id}')">
                        <span class="material-symbols-outlined" style="font-size:14px;">add</span> Thêm
                    </button>
                </div>
            `).join('');

            suggestionsDropdown.classList.remove('hidden');
        }
    });
}

// --- LIVE YOUTUBE SEARCH SUGGESTIONS ---
let searchDebounceTimer = null;
let latestSearchRequestId = 0;
let isHoveringSuggestions = false;

function setupSearchSuggestions() {
    const songInput = document.getElementById('song-input');
    const suggestionsDropdown = document.getElementById('search-suggestions');
    const mobileInput = document.getElementById('mobile-song-input');
    const mobileDropdown = document.getElementById('mobile-search-suggestions');

    if (suggestionsDropdown) {
        suggestionsDropdown.addEventListener('mouseenter', () => { isHoveringSuggestions = true; });
        suggestionsDropdown.addEventListener('mouseleave', () => { isHoveringSuggestions = false; });
    }

    if (songInput && suggestionsDropdown) {
        songInput.addEventListener('input', () => {
            const query = songInput.value.trim();
            clearTimeout(searchDebounceTimer);

            if (query.length < 2) {
                latestSearchRequestId++;
                suggestionsDropdown.innerHTML = '';
                suggestionsDropdown.classList.add('hidden');
                return;
            }

            const requestId = ++latestSearchRequestId;

            searchDebounceTimer = setTimeout(() => {
                socket.emit('searchSuggestions', query, (videos) => {
                    // Drop stale out-of-order responses or updates while mouse is hovering dropdown
                    if (requestId !== latestSearchRequestId) return;
                    if (songInput.value.trim() !== query) return;
                    if (isHoveringSuggestions) return;

                    if (!videos || !videos.length) {
                        suggestionsDropdown.innerHTML = '';
                        suggestionsDropdown.classList.add('hidden');
                        return;
                    }

                    suggestionsDropdown.innerHTML = videos.map(v => `
                        <div class="search-suggestion-item" onclick="addSuggestedSong('${v.id}')">
                            <img src="${escapeHtml(v.thumbnail)}" class="search-suggestion-thumb" alt="thumbnail" onerror="this.onerror=null; this.src='/assets/images/music-placeholder.png';">
                            <div class="search-suggestion-info">
                                <div class="search-suggestion-title" title="${escapeHtml(v.title)}">${escapeHtml(v.title)}</div>
                                <div class="search-suggestion-meta">${escapeHtml(v.author)} ${v.timestamp ? '• ' + escapeHtml(v.timestamp) : ''}</div>
                            </div>
                            <button class="search-suggestion-add-btn" onclick="event.stopPropagation(); addSuggestedSong('${v.id}')">
                                <span class="material-symbols-outlined" style="font-size:14px;">add</span> Thêm
                            </button>
                        </div>
                    `).join('');

                    suggestionsDropdown.classList.remove('hidden');
                });
            }, 300);
        });

        songInput.addEventListener('focus', () => {
            if (suggestionsDropdown.children.length > 0 && songInput.value.trim().length >= 2) {
                suggestionsDropdown.classList.remove('hidden');
            }
        });
    }

    if (mobileInput && mobileDropdown) {
        mobileInput.addEventListener('input', () => {
            const query = mobileInput.value.trim();
            clearTimeout(searchDebounceTimer);

            if (query.length < 2) {
                latestSearchRequestId++;
                mobileDropdown.innerHTML = '';
                mobileDropdown.classList.add('hidden');
                return;
            }

            const requestId = ++latestSearchRequestId;

            searchDebounceTimer = setTimeout(() => {
                socket.emit('searchSuggestions', query, (videos) => {
                    if (requestId !== latestSearchRequestId) return;
                    if (mobileInput.value.trim() !== query) return;

                    if (!videos || !videos.length) {
                        mobileDropdown.innerHTML = '';
                        mobileDropdown.classList.add('hidden');
                        return;
                    }

                    mobileDropdown.innerHTML = videos.map(v => `
                        <div class="search-suggestion-item" onclick="addSuggestedSong('${v.id}')">
                            <img src="${escapeHtml(v.thumbnail)}" class="search-suggestion-thumb" alt="thumbnail" onerror="this.onerror=null; this.src='/assets/images/music-placeholder.png';">
                            <div class="search-suggestion-info">
                                <div class="search-suggestion-title" title="${escapeHtml(v.title)}">${escapeHtml(v.title)}</div>
                                <div class="search-suggestion-meta">${escapeHtml(v.author)} ${v.timestamp ? '• ' + escapeHtml(v.timestamp) : ''}</div>
                            </div>
                            <button class="search-suggestion-add-btn" onclick="event.stopPropagation(); addSuggestedSong('${v.id}')">
                                <span class="material-symbols-outlined" style="font-size:14px;">add</span> Thêm
                            </button>
                        </div>
                    `).join('');

                    mobileDropdown.classList.remove('hidden');
                });
            }, 300);
        });
    }

    document.addEventListener('click', (e) => {
        const searchWrapper = document.getElementById('navbar-search');
        if (searchWrapper && !searchWrapper.contains(e.target)) {
            if (suggestionsDropdown) suggestionsDropdown.classList.add('hidden');
        }
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            if (suggestionsDropdown) suggestionsDropdown.classList.add('hidden');
            closeMobileSearch();
        }
    });
}

function addSuggestedSong(videoId) {
    const suggestionsDropdown = document.getElementById('search-suggestions');
    const mobileDropdown = document.getElementById('mobile-search-suggestions');
    const songInput = document.getElementById('song-input');
    const mobileInput = document.getElementById('mobile-song-input');

    if (suggestionsDropdown) suggestionsDropdown.classList.add('hidden');
    if (mobileDropdown) mobileDropdown.classList.add('hidden');
    if (songInput) songInput.value = '';
    if (mobileInput) mobileInput.value = '';
    closeMobileSearch();

    socket.emit('addSong', videoId, (res) => {
        if (res && res.success) {
            showToastNotification('✅ Đã thêm bài hát vào hàng đợi!');
        } else {
            showToastNotification('⚠️ ' + (res && res.message ? res.message : "Bài hát đã có trong hàng đợi hoặc có lỗi!"));
        }
    });
}

document.addEventListener('DOMContentLoaded', () => {
    setupSearchSuggestions();
});
if (document.readyState !== 'loading') {
    setupSearchSuggestions();
}

function nextSong() { socket.emit('adminNextSong'); }

socket.on('updatePlaylist', (list) => { updatePlaylistUI(list); });
socket.on('changeVideo', (data) => {
    window.pendingCueOnly = false;
    const vidId = data.id || data;
    const vidTitle = data.title || 'Trạm Nhạc Live';

    if (vidTitle && vidTitle !== 'Trạm Nhạc Live') {
        showToastNotification(`Đang phát: ${vidTitle}`);
    }

    if (player) {
        if (typeof player.loadVideoById === 'function') {
            if (window.currentVideoId === vidId && typeof player.seekTo === 'function') {
                player.seekTo(0);
                if (typeof player.playVideo === 'function') player.playVideo();
            } else {
                player.loadVideoById(vidId);
            }
        } else {
            pendingVideoId = vidId;
        }
    }
    window.currentVideoId = vidId;
    window.currentVideoTitle = vidTitle;
    initialVideoId = vidId;
    document.title = vidTitle;
    document.getElementById('welcome-title').innerText = vidTitle;
    const miniTitle = document.getElementById('mini-player-title');
    if (miniTitle) miniTitle.textContent = vidTitle;
    fetchLyrics(vidTitle);
    extractAndApplySongTheme(vidId);
});
socket.on('stopVideo', () => {
    if (player && typeof player.stopVideo === 'function') {
        player.stopVideo();
    } else {
        pendingVideoId = null;
    }
    initialVideoId = '';
    window.currentVideoId = '';
    window.currentVideoTitle = '';
    document.title = 'Trạm Nhạc Live';
    document.getElementById('welcome-title').innerText = 'Chưa có bài hát nào';
    const miniTitle = document.getElementById('mini-player-title');
    if (miniTitle) miniTitle.textContent = 'Chưa có bài hát nào';
    document.getElementById('lyric-content').innerHTML = '<div class="lyric-loading">Chưa có bài hát nào</div>';
    stopLyricSync();
    resetDynamicSongTheme();
});
socket.on('loopModeUpdate', (mode) => {
    isLoopMode = mode;
    updateLoopUI();
});

function toggleLoop() {
    socket.emit('adminToggleLoop');
}

// ==========================================
// 1. DJ RADIO CONTROLLER
// ==========================================
let isDjRadioActive = true;

function updateDjRadioUI(state) {
    isDjRadioActive = !!state;
    const btn = document.getElementById('btn-dj-radio');
    const label = document.getElementById('dj-radio-label');
    if (btn) btn.classList.toggle('active', isDjRadioActive);
    if (label) label.textContent = isDjRadioActive ? 'DJ Radio: Bật' : 'DJ Radio: Tắt';
}

function toggleDjRadio() {
    socket.emit('toggleDjRadio');
}

socket.on('djRadioUpdate', (state) => {
    updateDjRadioUI(state);
});

// ==========================================
// 2. LIVE FLOATING REACTIONS
// ==========================================
let lastReactionSentTime = 0;

function triggerFloatingReaction(emoji) {
    if (!emoji) return;
    const now = Date.now();
    // Bắn đúng 1 biểu tượng tại máy người gửi (zero latency)
    spawnFloatingReaction(emoji);

    // Giới hạn tần suất gửi lên server để tránh spam
    if (now - lastReactionSentTime > 100) {
        lastReactionSentTime = now;
        if (socket && socket.connected) {
            socket.emit('liveReaction', { emoji });
        }
    }
}

function spawnFloatingReaction(emoji) {
    const stream = document.getElementById('floating-reactions-stream');
    if (!stream) return;

    const el = document.createElement('div');
    el.className = 'floating-reaction-item';
    el.textContent = emoji;

    // Vị trí ngẫu nhiên dọc theo cạnh dưới của khung video (6% đến 90%)
    const startLeft = 6 + Math.random() * 84;
    const sway = (Math.random() * 70 - 35); // Độ lắc lượn ngang (-35px đến +35px)
    const rot = (Math.random() * 50 - 25);  // Góc nghiêng xoay (-25deg đến +25deg)
    const scale = 0.9 + Math.random() * 0.35; // Kích thước biến thiên nhẹ tự nhiên

    el.style.left = `${startLeft}%`;
    el.style.setProperty('--sway', `${sway}px`);
    el.style.setProperty('--rot', `${rot}deg`);
    el.style.setProperty('--scale', `${scale}`);

    stream.appendChild(el);
    setTimeout(() => {
        if (el.parentNode) el.parentNode.removeChild(el);
    }, 2400);
}

socket.on('newLiveReaction', (data) => {
    if (data && data.emoji) {
        spawnFloatingReaction(data.emoji);
    }
});

// ==========================================
// 3. THEME ĐỔI MÀU THEO BÌA BÀI HÁT (DYNAMIC GLOW)
// ==========================================
let isDynamicGlowEnabled = localStorage.getItem('musiclive_dynamic_glow') !== 'false';

function toggleDynamicGlowSetting(checked) {
    isDynamicGlowEnabled = !!checked;
    localStorage.setItem('musiclive_dynamic_glow', String(isDynamicGlowEnabled));
    const glowEl = document.getElementById('dynamic-ambient-glow');
    if (glowEl) glowEl.style.display = isDynamicGlowEnabled ? 'block' : 'none';
    if (isDynamicGlowEnabled && window.currentVideoId) {
        extractAndApplySongTheme(window.currentVideoId);
    } else {
        resetDynamicSongTheme();
    }
}

function extractAndApplySongTheme(videoId) {
    if (!videoId || !isDynamicGlowEnabled) return;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = function () {
        try {
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            canvas.width = 32;
            canvas.height = 32;
            ctx.drawImage(img, 0, 0, 32, 32);
            const p = ctx.getImageData(0, 0, 32, 32).data;

            let maxSat = 0, bestR = 255, bestG = 117, bestB = 160;
            let sumR = 0, sumG = 0, sumB = 0, validPixels = 0;

            for (let i = 0; i < p.length; i += 4) {
                const r = p[i], g = p[i + 1], b = p[i + 2];
                const max = Math.max(r, g, b), min = Math.min(r, g, b);
                const sat = max === 0 ? 0 : (max - min) / max;
                const lum = 0.299 * r + 0.587 * g + 0.114 * b;

                // Chọn màu có độ bão hòa tươi tắn, không quá tối hoặc quá cháy trắng
                if (lum > 25 && lum < 235 && sat > 0.15) {
                    sumR += r; sumG += g; sumB += b;
                    validPixels++;
                    if (sat > maxSat) {
                        maxSat = sat;
                        bestR = r; bestG = g; bestB = b;
                    }
                }
            }

            let finalR = bestR, finalG = bestG, finalB = bestB;
            if (validPixels > 0) {
                finalR = Math.round(bestR * 0.7 + (sumR / validPixels) * 0.3);
                finalG = Math.round(bestG * 0.7 + (sumG / validPixels) * 0.3);
                finalB = Math.round(bestB * 0.7 + (sumB / validPixels) * 0.3);
            }

            document.documentElement.style.setProperty('--song-accent-rgb', `${finalR}, ${finalG}, ${finalB}`);
            document.documentElement.style.setProperty('--song-accent-color', `rgb(${finalR}, ${finalG}, ${finalB})`);

            const glowEl = document.getElementById('dynamic-ambient-glow');
            if (glowEl && isDynamicGlowEnabled) {
                glowEl.style.background = `radial-gradient(circle at 45% 15%, rgba(${finalR}, ${finalG}, ${finalB}, 0.26) 0%, rgba(${finalR}, ${finalG}, ${finalB}, 0.08) 50%, transparent 80%)`;
            }
        } catch (e) {
            console.warn('Lỗi phân tích màu bìa bài hát:', e);
        }
    };
    img.src = `/api/avatar-proxy?url=${encodeURIComponent('https://img.youtube.com/vi/' + videoId + '/mqdefault.jpg')}`;
}

function resetDynamicSongTheme() {
    document.documentElement.style.removeProperty('--song-accent-rgb');
    document.documentElement.style.removeProperty('--song-accent-color');
    const glowEl = document.getElementById('dynamic-ambient-glow');
    if (glowEl) glowEl.style.background = 'none';
}

// ==========================================
// 4. CHẾ ĐỘ CỬA SỔ NỔI MINI-PLAYER (PICTURE-IN-PICTURE)
// ==========================================
let isMiniPlayerActive = false;
let isAutoPipEnabled = localStorage.getItem('musiclive_auto_pip') !== 'false';

function toggleAutoPipSetting(checked) {
    isAutoPipEnabled = !!checked;
    localStorage.setItem('musiclive_auto_pip', String(isAutoPipEnabled));
}

function toggleMiniPlayer(forceState) {
    const playerEl = document.getElementById('player-container');
    const leftCol = document.getElementById('left-column');
    const pipBtn = document.getElementById('btn-toggle-pip');
    const pipIcon = document.getElementById('pip-btn-icon');
    const pipLabel = document.getElementById('pip-btn-label');
    const miniTitle = document.getElementById('mini-player-title');

    if (!playerEl) return;

    if (forceState !== undefined) {
        isMiniPlayerActive = !!forceState;
    } else {
        isMiniPlayerActive = !isMiniPlayerActive;
    }

    // If restoring while on another tab, return smoothly to home tab
    if (!isMiniPlayerActive && leftCol && leftCol.classList.contains('not-home')) {
        showTab('home');
        return;
    }

    playerEl.classList.toggle('is-mini-player', isMiniPlayerActive);
    if (pipBtn) pipBtn.classList.toggle('active', isMiniPlayerActive);
    if (pipIcon) pipIcon.textContent = isMiniPlayerActive ? 'close_fullscreen' : 'picture_in_picture_alt';
    if (pipLabel) pipLabel.textContent = isMiniPlayerActive ? 'Phóng to' : 'Mini Player';
    if (miniTitle) miniTitle.textContent = window.currentVideoTitle || 'Đang phát nhạc';

    if (isMiniPlayerActive) {
        requestAnimationFrame(() => {
            requestAnimationFrame(() => {
                applyMiniPlayerSavedPos();
            });
        });
    } else {
        playerEl.style.transform = '';
    }
}

// Hook vào sự kiện chuyển tab không gian (Pomodoro, Phòng học, Video)
window.onWorkspaceViewChanged = function(view) {
    if (!isAutoPipEnabled) return;
    if (view === 'pomodoro' || view === 'study') {
        toggleMiniPlayer(true);
    } else if (view === 'video') {
        toggleMiniPlayer(false);
    }
};

function updateLoopUI() {
    const btn = document.getElementById('btn-loop');
    if (btn) {
        btn.classList.toggle('active', isLoopMode);
        btn.title = isLoopMode ? 'Chế độ lặp: BẬT 🔁' : 'Chế độ lặp: TẮT';
    }
}

function updatePlaylistUI(list) {
    const ui = document.getElementById('playlist-ui');
    if (list.length === 0) {
        ui.innerHTML = '<div>Chưa có bài nào chờ.</div>';
    } else {
        ui.innerHTML = list.map((song, i) => `
                    <div data-id="${i}" class="playlist-item" style="display: flex; align-items: center; gap: 10px; padding: 8px 0; border-bottom: 1px solid var(--border-color); ${myRole === 'admin' ? 'cursor: grab;' : ''}">
                        <span class="song-idx" style="color: var(--text-muted); font-size: 12px; width: 20px;">${myRole === 'admin' ? '☰' : (i + 1)}</span>
                        <img src="${song.thumbnail}" alt="thumb" style="width: 80px; height: 45px; object-fit: cover; border-radius: 4px;">
                        <div class="song-info" style="flex: 1; display: flex; flex-direction: column; overflow: hidden;">
                            <span class="song-title" title="${escapeHtml(song.title)}" style="font-size: 13px; font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${escapeHtml(song.title)}</span>
                            <span class="song-id-text" style="font-size: 11px; color: var(--text-muted);">
                                Thêm bởi: <strong style="color: ${escapeHtml(song.addedByColor || '#aaaaaa')}">${escapeHtml(song.addedBy || 'Ẩn danh')}</strong>
                            </span>
                        </div>
                        ${myRole === 'admin' ? `<button style="background: none; color: red; border: none; border-radius: 4px; cursor: pointer; padding: 4px 8px; font-size: 12px; display: flex; align-items: center; justify-content: center;" onclick="removeSong(${i})"><span class="material-symbols-outlined" style="font-size: 16px;">delete</span></button>` : ''}
                    </div>
                `).join('');
    }

    if (myRole === 'admin' && typeof Sortable !== 'undefined' && list.length > 1) {
        if (window.playlistSortable) {
            window.playlistSortable.destroy();
        }
        window.playlistSortable = new Sortable(ui, {
            animation: 150,
            handle: '.playlist-item',
            onEnd: function (evt) {
                const newPlaylist = [];
                const items = ui.querySelectorAll('.playlist-item');
                items.forEach(item => {
                    const oldIndex = parseInt(item.getAttribute('data-id'));
                    newPlaylist.push(list[oldIndex]);
                });
                socket.emit('adminReorderPlaylist', newPlaylist);
            }
        });
    }
}

function forceSync() {
    if (player && player.playVideo) {
        player.playVideo();
        socket.emit('requestSync');
        const btn = document.getElementById('sync-btn');
        btn.innerHTML = '<span class="material-symbols-outlined" style="font-size:18px;vertical-align:text-bottom;margin-right:4px;">sync</span>';
        btn.classList.remove('active');
    }
}

socket.on('memberRequestSync', () => {
    if (myRole === 'admin' && player) {
        const state = typeof player.getPlayerState === 'function' ? player.getPlayerState() : -1;
        if (state === YT.PlayerState.PLAYING || state === YT.PlayerState.BUFFERING || state === YT.PlayerState.UNSTARTED) {
            socket.emit('adminPlay', player.getCurrentTime());
        } else if (state === YT.PlayerState.PAUSED) {
            socket.emit('adminPause');
        }
    }
});

socket.on('memberPlay', (time) => {
    if (player) {
        let isLive = false;
        try {
            const duration = typeof player.getDuration === 'function' ? player.getDuration() : 0;
            isLive = duration === 0 || (player.getVideoData && player.getVideoData().isLive);
        } catch (e) { }

        let state = -1;
        try {
            state = typeof player.getPlayerState === 'function' ? player.getPlayerState() : -1;
        } catch (e) { }

        let diff = 0;
        try {
            diff = Math.abs(player.getCurrentTime() - time);
        } catch (e) { }

        if (diff > 1.5 && !isLive) {
            window.ignoreNextStateChange = true;
            window.lastSyncTime = Date.now();
            if (typeof player.seekTo === 'function') player.seekTo(time);
        }

        if (state !== YT.PlayerState.PLAYING) {
            window.ignoreNextStateChange = true;
            window.lastSyncTime = Date.now();
            player.playVideo();
        }
    }
});

socket.on('memberPause', () => {
    if (player) {
        const state = typeof player.getPlayerState === 'function' ? player.getPlayerState() : -1;
        if (state !== YT.PlayerState.PAUSED) {
            window.ignoreNextStateChange = true;
            window.lastSyncTime = Date.now();
            player.pauseVideo();
        }
    }
});


function escapeHtml(str) {
    if (!str) return '';
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
}

const EMOJI_DATA = {
    'Mặt cười': ['😀', '😃', '😄', '😁', '😆', '😅', '🤣', '😂', '🙂', '😊', '😇', '🥰', '😍', '🤩', '😘', '😗', '😚', '😙', '🥲', '😋', '😛', '😜', '🤪', '😝', '🤑', '🤗', '🤭', '🫢', '🫣', '🤫', '🤔', '🫡'],
    'Cảm xúc': ['😐', '😑', '😶', '🫥', '😏', '😒', '🙄', '😬', '🤥', '😌', '😔', '😪', '🤤', '😴', '😷', '🤒', '🤕', '🤢', '🤮', '🥵', '🥶', '🥴', '😵', '🤯', '🤠', '🥳', '🥸', '😎', '🤓', '🧐'],
    'Cử chỉ': ['👋', '🤚', '🖐', '✋', '🖖', '🫱', '🫲', '🫳', '🫴', '👌', '🤌', '🤏', '✌️', '🤞', '🫰', '🤟', '🤘', '🤙', '👈', '👉', '👆', '🖕', '👇', '☝️', '🫵', '👍', '👎', '✊', '👊', '🤛'],
    'Trái tim': ['❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍', '🤎', '💔', '❤️‍🔥', '❤️‍🩹', '💕', '💞', '💓', '💗', '💖', '💘', '💝', '💟'],
    'Thú vật': ['🐶', '🐱', '🐭', '🐹', '🐰', '🦊', '🐻', '🐼', '🐻‍❄️', '🐨', '🐯', '🦁', '🐮', '🐷', '🐸', '🐵', '🙈', '🙉', '🙊', '🐔', '🐧', '🐦', '🦅', '🦆', '🦉'],
    'Đồ ăn': ['🍎', '🍐', '🍊', '🍋', '🍌', '🍉', '🍇', '🍓', '🫐', '🍈', '🍒', '🍑', '🥭', '🍍', '🥥', '🥝', '🍅', '🥑', '🍕', '🍔', '🍟', '🌭', '🍿', '🧁', '🍰'],
    'Hoạt động': ['⚽', '🏀', '🏈', '⚾', '🥎', '🎾', '🏐', '🏉', '🥏', '🎱', '🏓', '🎮', '🎯', '🎪', '🎭', '🎨', '🎬', '🎤', '🎧', '🎼', '🎹', '🥁', '🎷', '🎺', '🎸'],
    'Biểu tượng': ['💯', '🔥', '✨', '🌟', '💫', '⭐', '🎉', '🎊', '🏆', '🥇', '🏅', '🎖', '🎗', '🎁', '💰', '💎', '🔔', '📢', '💬', '💭', '🗯', '♥️', '♠️', '♣️', '♦️']
};

let pickerVisible = false;
let currentPickerTab = 'emoji';
let gifSearchTimeout = null;

function populateEmojiGrid() {
    const grid = document.getElementById('emoji-panel');
    let html = '';
    for (const [category, emojis] of Object.entries(EMOJI_DATA)) {
        html += `<div class="emoji-category-label">${category}</div>`;
        for (const emoji of emojis) {
            html += `<div class="emoji-item" onclick="insertEmoji('${emoji}')">${emoji}</div>`;
        }
    }
    grid.innerHTML = html;
}

function insertEmoji(emoji) {
    const input = document.getElementById('chat-input');
    const start = input.selectionStart;
    const end = input.selectionEnd;
    const text = input.value;
    input.value = text.substring(0, start) + emoji + text.substring(end);
    input.focus();
    input.selectionStart = input.selectionEnd = start + emoji.length;
}

function togglePicker() {
    const popup = document.getElementById('picker-popup');
    const btn = document.getElementById('emoji-toggle-btn');
    pickerVisible = !pickerVisible;
    popup.classList.toggle('hidden', !pickerVisible);
    btn.classList.toggle('active', pickerVisible);
    if (pickerVisible) {
        setTimeout(() => { if (window.LiquidGlass) window.LiquidGlass.refresh(); }, 50);
        if (currentPickerTab === 'gif') {
            loadTrendingGifs();
        }
    }
}

function switchPickerTab(tab) {
    currentPickerTab = tab;
    document.getElementById('tab-emoji').classList.toggle('active', tab === 'emoji');
    document.getElementById('tab-gif').classList.toggle('active', tab === 'gif');
    document.getElementById('emoji-panel').classList.toggle('hidden', tab !== 'emoji');
    document.getElementById('gif-panel').classList.toggle('hidden', tab !== 'gif');
    if (tab === 'gif') {
        loadTrendingGifs();
        document.getElementById('gif-search-input').focus();
    }
}

document.addEventListener('click', (e) => {
    const popup = document.getElementById('picker-popup');
    const toggleBtn = document.getElementById('emoji-toggle-btn');
    if (pickerVisible && !popup.contains(e.target) && e.target !== toggleBtn) {
        pickerVisible = false;
        popup.classList.add('hidden');
        toggleBtn.classList.remove('active');
    }
});


const KLIPY_API_KEY = '0Y7PJdRTbgPWV1aGkzA6FwklXAW5osXemiX4dFr4aJrgtxO4QF4E40Pc6WdEDzRS';
let trendingLoaded = false;

function loadTrendingGifs() {
    if (trendingLoaded) return;
    const results = document.getElementById('gif-results');
    results.innerHTML = '<div class="gif-results-loading">🔄 Đang tải GIF xu hướng...</div>';
    fetch(`https://api.klipy.com/v2/featured?key=${KLIPY_API_KEY}&limit=20&media_filter=tinygif,gif`)
        .then(r => r.json())
        .then(data => {
            trendingLoaded = true;
            renderGifResults(data.results || []);
        })
        .catch(() => {
            results.innerHTML = '<div class="gif-results-loading">Không thể tải GIF. Hãy thử tìm kiếm!</div>';
        });
}

function debouncedGifSearch() {
    clearTimeout(gifSearchTimeout);
    gifSearchTimeout = setTimeout(searchGifs, 400);
}

function searchGifs() {
    const query = document.getElementById('gif-search-input').value.trim();
    const results = document.getElementById('gif-results');
    if (!query) {
        trendingLoaded = false;
        loadTrendingGifs();
        return;
    }
    results.innerHTML = '<div class="gif-results-loading">🔍 Đang tìm kiếm...</div>';
    fetch(`https://api.klipy.com/v2/search?key=${KLIPY_API_KEY}&q=${encodeURIComponent(query)}&limit=20&media_filter=tinygif,gif`)
        .then(r => r.json())
        .then(data => renderGifResults(data.results || []))
        .catch(() => {
            results.innerHTML = '<div class="gif-results-loading">Lỗi tìm kiếm GIF ❌</div>';
        });
}

function renderGifResults(gifs) {
    const results = document.getElementById('gif-results');
    if (gifs.length === 0) {
        results.innerHTML = '<div class="gif-results-loading">Không tìm thấy GIF nào 😢</div>';
        return;
    }
    results.innerHTML = gifs.map(gif => {
        const tinyUrl = gif.media_formats?.tinygif?.url || gif.media_formats?.gif?.url || '';
        const fullUrl = gif.media_formats?.gif?.url || tinyUrl;
        return `<div class="gif-result-item" onclick="sendGif('${escapeHtml(fullUrl)}')">
                    <img src="${escapeHtml(tinyUrl)}" alt="GIF" loading="lazy">
                </div>`;
    }).join('');
}

function sendGif(gifUrl) {
    socket.emit('sendMessage', { type: 'gif', gifUrl: gifUrl });
    pickerVisible = false;
    document.getElementById('picker-popup').classList.add('hidden');
    document.getElementById('emoji-toggle-btn').classList.remove('active');
}

populateEmojiGrid();


let inlineSuggestTimeout = null;
let lastSuggestQuery = '';

function onChatInputChange() {
    notifyTyping();

    const input = document.getElementById('chat-input');
    const text = input.value.trim();

    if (pickerVisible) return;

    if (!text || text.length < 2) {
        hideGifSuggestions();
        lastSuggestQuery = '';
        return;
    }

    const words = text.split(/\s+/);
    const query = words[words.length - 1];

    if (query.length < 2 || query === lastSuggestQuery) return;
    lastSuggestQuery = query;

    clearTimeout(inlineSuggestTimeout);
    inlineSuggestTimeout = setTimeout(() => fetchInlineGifs(query), 350);
}

function fetchInlineGifs(query) {
    fetch(`https://api.klipy.com/v2/search?key=${KLIPY_API_KEY}&q=${encodeURIComponent(query)}&limit=10&media_filter=tinygif,gif`)
        .then(r => r.json())
        .then(data => {
            const gifs = data.results || [];
            if (gifs.length > 0) {
                showGifSuggestions(gifs);
            } else {
                hideGifSuggestions();
            }
        })
        .catch(() => hideGifSuggestions());
}

function showGifSuggestions(gifs) {
    const strip = document.getElementById('gif-suggest-strip');
    strip.innerHTML = '<div class="gif-suggest-label"></div>' +
        gifs.map(gif => {
            const tinyUrl = gif.media_formats?.tinygif?.url || gif.media_formats?.gif?.url || '';
            const fullUrl = gif.media_formats?.gif?.url || tinyUrl;
            return `<div class="gif-suggest-item" onclick="sendInlineGif('${escapeHtml(fullUrl)}')">
                        <img src="${escapeHtml(tinyUrl)}" alt="GIF" loading="lazy">
                    </div>`;
        }).join('');
    strip.classList.add('active');
    strip.scrollLeft = 0;
}

function hideGifSuggestions() {
    const strip = document.getElementById('gif-suggest-strip');
    strip.classList.remove('active');
    strip.innerHTML = '';
    lastSuggestQuery = '';
}

function sendInlineGif(gifUrl) {
    socket.emit('sendMessage', { type: 'gif', gifUrl: gifUrl });
    document.getElementById('chat-input').value = '';
    hideGifSuggestions();
}


let chatBubbleOpen = false;
let unreadCount = 0;

function switchRightTab(tabName) {
    const tabChat = document.getElementById('tab-chat');
    const tabLyric = document.getElementById('tab-lyric');
    const chatArea = document.getElementById('chat-area-container');
    const lyricArea = document.getElementById('lyric-area-container');
    const chatFab = document.getElementById('chat-bubble-btn');
    const lyricFab = document.getElementById('lyric-bubble-btn');

    if (tabChat && tabLyric) {
        tabChat.classList.toggle('active', tabName === 'chat');
        tabLyric.classList.toggle('active', tabName === 'lyric');
        tabChat.style.fontWeight = '';
        tabChat.style.color = '';
        tabLyric.style.fontWeight = '';
        tabLyric.style.color = '';
    }

    if (tabName === 'chat') {
        if (chatArea) chatArea.classList.remove('hidden');
        if (lyricArea) lyricArea.classList.add('hidden');
        if (chatFab) chatFab.classList.add('active-tab');
        if (lyricFab) lyricFab.classList.remove('active-tab');
    } else {
        if (lyricArea) lyricArea.classList.remove('hidden');
        if (chatArea) chatArea.classList.add('hidden');
        if (chatFab) chatFab.classList.remove('active-tab');
        if (lyricFab) lyricFab.classList.add('active-tab');
        if (typeof window.renderLyricView === 'function') {
            window.renderLyricView();
        }
    }
}

function toggleLyricBubble() {
    const chatPanel = document.querySelector('.right-column');
    if (chatBubbleOpen && document.getElementById('lyric-area-container').classList.contains('hidden')) {
        // Chat is open, but looking at chat -> switch to lyric
        switchRightTab('lyric');
    } else if (chatBubbleOpen) {
        // Lyric is open -> close entirely
        toggleChatBubble();
    } else {
        // Closed -> open and switch to lyric
        toggleChatBubble();
        switchRightTab('lyric');
    }
}


let fabExpanded = false;

function toggleFabMenu() {
    if (chatBubbleOpen) {
        toggleChatBubble();
        return;
    }

    fabExpanded = !fabExpanded;
    const container = document.getElementById('mobile-fab-menu');
    const toggleIcon = document.getElementById('fab-toggle-icon');
    const toggleBtn = document.getElementById('main-fab-toggle');

    if (fabExpanded) {
        container.classList.add('expanded');
        toggleIcon.style.transform = 'rotate(90deg)';
        toggleBtn.style.background = 'rgba(255, 255, 255, 0.2)';
    } else {
        container.classList.remove('expanded');
        toggleIcon.style.transform = 'rotate(0deg)';
        toggleBtn.style.background = 'var(--accent)';
    }
}

function toggleChatBubble() {
    chatBubbleOpen = !chatBubbleOpen;
    const chatPanel = document.querySelector('.right-column');
    const bubbleBtn = document.getElementById('chat-bubble-btn');
    const lyricBtn = document.getElementById('lyric-bubble-btn');

    const fabContainer = document.getElementById('mobile-fab-menu');
    const toggleBtn = document.getElementById('main-fab-toggle');
    const toggleIcon = document.getElementById('fab-toggle-icon');

    if (chatBubbleOpen) {
        chatPanel.classList.add('chat-open');
        if (bubbleBtn) bubbleBtn.classList.add('chat-is-open');

        // Collapse menu if open
        fabExpanded = false;
        if (fabContainer) fabContainer.classList.remove('expanded');
        // Change main FAB to Close icon
        if (toggleIcon) {
            toggleIcon.textContent = 'close';
            toggleIcon.style.transform = 'rotate(90deg)';
        }
        if (toggleBtn) toggleBtn.style.background = 'rgba(255, 255, 255, 0.2)';

        unreadCount = 0;
        updateChatBadge();
        const chatBox = document.getElementById('chat-box-ui');
        setTimeout(() => { chatBox.scrollTop = chatBox.scrollHeight; }, 100);
        setTimeout(() => { document.getElementById('chat-input').focus(); }, 200);

        // Add mobile-mini to trigger mini player on mobile
        document.getElementById('left-column').classList.add('mobile-mini');
    } else {
        chatPanel.classList.remove('chat-open');
        if (bubbleBtn) bubbleBtn.classList.remove('chat-is-open');
        if (bubbleBtn) bubbleBtn.classList.remove('active-tab');
        if (lyricBtn) lyricBtn.classList.remove('active-tab');

        // Revert main FAB to Menu icon
        if (toggleIcon) {
            toggleIcon.textContent = 'menu';
            toggleIcon.style.transform = 'rotate(0deg)';
        }
        if (toggleBtn) toggleBtn.style.background = 'var(--accent)';

        // Remove mobile-mini
        document.getElementById('left-column').classList.remove('mobile-mini');
    }
}

function updateChatBadge() {
    const badge = document.getElementById('chat-badge');
    if (unreadCount > 0) {
        badge.textContent = unreadCount > 99 ? '99+' : unreadCount;
        badge.classList.remove('hidden-badge');
    } else {
        badge.classList.add('hidden-badge');
    }
}

const DRAW_COLORS = [
    '#000000', '#495057', '#ced4da', '#ffffff',
    '#ff4757', '#ff7f50', '#ffa502', '#2ed573',
    '#1e90ff', '#3742fa', '#70a1ff', '#ffb8b8',
    '#ffdd59', '#7d5fff', '#18dcff', '#8b4513'
];
let drawColor = '#000000', drawSize = 7, isEraser = false, isDrawing = false;
let drawLastX = 0, drawLastY = 0;
let amIDrawer = false;
let drawGameActive = false;
let drawGuessedCorrectly = false;
let canvasGridEnabled = true;


(function initDrawColors() {
    const container = document.getElementById('draw-colors');
    if (!container) return;
    container.innerHTML = DRAW_COLORS.map((c, i) =>
        `<button class="draw-color-btn${i === 0 ? ' active' : ''}" style="background:${c}${c.toLowerCase() === '#ffffff' ? ';border:1px solid #ddd' : ''}" onclick="setDrawColor('${c}',this)" title="Màu ${c}"></button>`
    ).join('');
})();

function setDrawColor(c, btn) {
    drawColor = c; isEraser = false;
    const eraserBtn = document.getElementById('eraser-btn');
    if (eraserBtn) eraserBtn.classList.remove('active');
    document.querySelectorAll('.draw-color-btn').forEach(b => b.classList.remove('active'));
    if (btn) btn.classList.add('active');
}

function setCustomDrawColor(val) {
    if (!val) return;
    drawColor = val; isEraser = false;
    const eraserBtn = document.getElementById('eraser-btn');
    if (eraserBtn) eraserBtn.classList.remove('active');
    document.querySelectorAll('.draw-color-btn').forEach(b => b.classList.remove('active'));
}

function setDrawSize(s, btn) {
    drawSize = Number(s);
    document.querySelectorAll('#draw-sizes-bar .draw-size-btn').forEach(b => b.classList.remove('active'));
    if (btn) btn.classList.add('active');
}

function toggleEraser() {
    isEraser = !isEraser;
    const eraserBtn = document.getElementById('eraser-btn');
    if (eraserBtn) eraserBtn.classList.toggle('active', isEraser);
}

function toggleCanvasGrid() {
    canvasGridEnabled = !canvasGridEnabled;
    const wrap = document.getElementById('draw-canvas-wrap');
    const gridBtn = document.getElementById('grid-toggle-btn');
    if (wrap) wrap.classList.toggle('grid-bg', canvasGridEnabled);
    if (gridBtn) gridBtn.classList.toggle('active', canvasGridEnabled);
}

function getDrawCanvas() { return document.getElementById('draw-canvas'); }

function getDrawCtx() {
    const c = getDrawCanvas();
    if (!c) return null;
    const ctx = c.getContext('2d');
    if (c.width !== c.offsetWidth || c.height !== c.offsetHeight) {
        const imgData = ctx.getImageData(0, 0, c.width, c.height);
        c.width = c.offsetWidth; c.height = c.offsetHeight;
        ctx.putImageData(imgData, 0, 0);
    }
    return ctx;
}

function resizeDrawCanvas() {
    const c = getDrawCanvas();
    if (!c) return;
    c.width = c.offsetWidth; c.height = c.offsetHeight;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, c.width, c.height);
}

function drawLine(x0, y0, x1, y1, color, size) {
    const ctx = getDrawCtx();
    if (!ctx) return;
    const c = getDrawCanvas();
    ctx.beginPath();
    ctx.moveTo(x0 * c.width, y0 * c.height);
    ctx.lineTo(x1 * c.width, y1 * c.height);

    if (color === 'eraser' || color === '#ffffff' || color === '#fff') {
        ctx.globalCompositeOperation = 'destination-out';
        ctx.strokeStyle = 'rgba(0,0,0,1)';
    } else {
        ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = color;
    }

    ctx.lineWidth = size;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
}

function getCanvasPos(e) {
    const c = getDrawCanvas(); const r = c.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return { x: (clientX - r.left) / r.width, y: (clientY - r.top) / r.height };
}

function onDrawStart(e) {
    if (!amIDrawer) return;
    e.preventDefault(); isDrawing = true;
    const pos = getCanvasPos(e); drawLastX = pos.x; drawLastY = pos.y;
}

function onDrawMove(e) {
    if (!amIDrawer || !isDrawing) return;
    e.preventDefault();
    const pos = getCanvasPos(e);
    const c = isEraser ? '#ffffff' : drawColor;
    const s = isEraser ? drawSize * 3 : drawSize;
    drawLine(drawLastX, drawLastY, pos.x, pos.y, c, s);
    socket.emit('drawStroke', { x0: drawLastX, y0: drawLastY, x1: pos.x, y1: pos.y, color: c, size: s });
    drawLastX = pos.x; drawLastY = pos.y;
}

function onDrawEnd(e) { isDrawing = false; }

const dc = getDrawCanvas();
if (dc) {
    dc.addEventListener('mousedown', onDrawStart);
    dc.addEventListener('mousemove', onDrawMove);
    dc.addEventListener('mouseup', onDrawEnd);
    dc.addEventListener('mouseleave', onDrawEnd);
    dc.addEventListener('touchstart', onDrawStart, { passive: false });
    dc.addEventListener('touchmove', onDrawMove, { passive: false });
    dc.addEventListener('touchend', onDrawEnd);
}

function clearDrawCanvas() {
    resizeDrawCanvas();
    socket.emit('drawClear');
}

function startDrawGame() {
    document.getElementById('draw-game-overlay').classList.remove('hidden');
    setTimeout(() => { if (window.LiquidGlass) window.LiquidGlass.refresh(); }, 50);
    if (myRole === 'admin') socket.emit('adminStartDrawGame');
}
function endDrawGame() { socket.emit('adminEndDrawGame'); }
function skipDrawWord() { socket.emit('skipWord'); }
function pickDrawer(id) { socket.emit('adminPickDrawer', id); }
function randomPickDrawer() { socket.emit('adminRandomPickDrawer'); }

function formatWordHintHtml(hint) {
    if (!hint) return '';
    const words = hint.split('   ');
    return '<div class="draw-word-display">' + words.map(w => {
        const letters = w.split(' ');
        return letters.map(l => {
            if (l === '_') return '<span class="draw-word-tile blank">_</span>';
            return `<span class="draw-word-tile revealed">${escapeHtml(l)}</span>`;
        }).join('');
    }).join('<span class="draw-word-space"></span>') + '</div>';
}

function renderDrawScores(scores) {
    const el = document.getElementById('draw-scores');
    if (!el) return;
    const arr = Object.values(scores).sort((a, b) => b.score - a.score);
    if (arr.length === 0) {
        el.innerHTML = '<span style="color:var(--text-muted);font-size:12px;">Chưa có lượt tính điểm nào</span>';
        return;
    }
    el.innerHTML = arr.map((s, idx) => {
        const medal = idx === 0 ? '🥇 ' : (idx === 1 ? '🥈 ' : (idx === 2 ? '🥉 ' : ''));
        const isTop1 = idx === 0 ? ' top-1' : '';
        return `<div class="draw-score-item${isTop1}">
            <span>${medal}</span>
            <span style="color:${escapeHtml(s.nameColor || '#fff')};font-weight:600;">${escapeHtml(s.name)}</span>
            <span class="draw-score-pts">${s.score}đ</span>
        </div>`;
    }).join('');
}

function renderDrawUserList(users) {
    const el = document.getElementById('draw-user-list');
    if (!el) return;
    if (myRole !== 'admin') {
        el.innerHTML = '<div style="color:var(--text-muted);font-size:14px;padding:12px;text-align:center;">Vui lòng chờ Admin chọn artist tiếp theo...</div>';
        return;
    }
    el.innerHTML = users.map(u => `
        <button class="draw-user-btn" style="color:${escapeHtml(u.nameColor || '#ffffff')}" onclick="pickDrawer('${u.id}')">
            <span class="material-symbols-outlined" style="font-size:16px;">brush</span>
            <span>${escapeHtml(u.name)}</span>
        </button>
    `).join('');
}

function showDrawPanel(panel) {
    document.getElementById('draw-waiting-panel').classList.toggle('hidden', panel !== 'waiting');
    document.getElementById('draw-canvas-panel').classList.toggle('hidden', panel !== 'canvas');
    document.getElementById('draw-round-result').classList.toggle('hidden', panel !== 'result');
    document.getElementById('draw-random-panel').classList.toggle('hidden', panel !== 'random');

    if (panel === 'waiting') {
        document.getElementById('draw-random-btn-container').classList.toggle('hidden', myRole !== 'admin');
    }
}

socket.on('drawGameStarted', (data) => {
    drawGameActive = true; amIDrawer = false; drawGuessedCorrectly = false;
    document.getElementById('draw-game-overlay').classList.remove('hidden');
    setTimeout(() => { if (window.LiquidGlass) window.LiquidGlass.refresh(); }, 50);
    if (myRole === 'admin') document.getElementById('draw-admin-tools-header').classList.remove('hidden');
    document.getElementById('draw-drawer-tools').classList.add('hidden');
    document.getElementById('draw-guess-area').classList.add('hidden');
    showDrawPanel('waiting');
    renderDrawUserList(data.users);
    renderDrawScores(data.scores || {});
    document.getElementById('draw-info').innerHTML = '<div style="color:var(--text-muted);">👆 Chọn artist để bắt đầu lượt mới</div>';
    document.getElementById('draw-timer').textContent = '--';
    const timerBadge = document.querySelector('.draw-timer-badge');
    if (timerBadge) timerBadge.classList.remove('urgent');
});

socket.on('drawRoundStart', (data) => {
    amIDrawer = (data.drawerId === socket.id);
    drawGuessedCorrectly = false;
    showDrawPanel('canvas');
    resizeDrawCanvas();
    const wrap = document.getElementById('draw-canvas-wrap');
    if (wrap && canvasGridEnabled) wrap.classList.add('grid-bg');

    document.getElementById('draw-tools-bar').classList.toggle('hidden', !amIDrawer);
    document.getElementById('draw-timer').textContent = data.timeLeft + 's';
    const timerBadge = document.querySelector('.draw-timer-badge');
    if (timerBadge) timerBadge.classList.remove('urgent');

    document.getElementById('draw-drawer-tools').classList.toggle('hidden', !amIDrawer);

    const guessArea = document.getElementById('draw-guess-area');
    guessArea.classList.toggle('hidden', amIDrawer);
    document.getElementById('draw-guess-input').value = '';
    document.getElementById('draw-guess-input').disabled = false;
    document.getElementById('draw-guess-input').placeholder = 'Gõ câu trả lời của bạn ở đây...';
    document.getElementById('draw-guess-feedback').textContent = '';
    document.getElementById('draw-guess-feedback').className = 'draw-guess-feedback';

    if (amIDrawer) {
        document.getElementById('draw-info').innerHTML = `
            <div style="font-weight:600;">Bạn đang vẽ! 
                <span class="draw-word-secret">
                    <span class="material-symbols-outlined" style="font-size:16px;">lock</span> 
                    Đang chờ nhận từ khóa...
                </span>
            </div>`;
    } else {
        document.getElementById('draw-info').innerHTML = `
            <div style="font-size:14px;">
                <span style="color:var(--text-muted);">Artist </span>
                <strong style="color:${escapeHtml(data.drawerNameColor || '#3ea6ff')};">${escapeHtml(data.drawerName)}</strong> 
                <span style="color:var(--text-muted);">đang vẽ</span>
            </div>
            ${formatWordHintHtml(data.hint)}`;
        setTimeout(() => document.getElementById('draw-guess-input').focus(), 300);
    }
});

socket.on('drawYourWord', (word) => {
    document.getElementById('draw-info').innerHTML = `
        <div style="font-weight:600;">Từ khóa của bạn: 
            <span class="draw-word-secret">
                <span class="material-symbols-outlined" style="font-size:18px;">palette</span> 
                ${escapeHtml(word).toUpperCase()}
            </span>
        </div>`;
});

socket.on('drawTimerUpdate', (t) => {
    const el = document.getElementById('draw-timer');
    if (el) el.textContent = t + 's';
    const badge = document.querySelector('.draw-timer-badge');
    if (badge) badge.classList.toggle('urgent', t <= 15);
});

socket.on('drawStroke', (data) => { drawLine(data.x0, data.y0, data.x1, data.y1, data.color, data.size); });
socket.on('drawClear', () => { resizeDrawCanvas(); });

socket.on('drawNewWord', (data) => {
    resizeDrawCanvas();
    if (!amIDrawer) {
        const info = document.getElementById('draw-info');
        info.innerHTML = `
            <div style="font-size:14px;">
                <span style="color:var(--text-muted);">Artist đang vẽ</span>
            </div>
            ${formatWordHintHtml(data.hint)}`;
    }
    document.getElementById('draw-timer').textContent = data.timeLeft + 's';
    const badge = document.querySelector('.draw-timer-badge');
    if (badge) badge.classList.remove('urgent');
});

socket.on('drawScoreUpdate', (scores) => { renderDrawScores(scores); });

socket.on('drawRoundEnd', (data) => {
    amIDrawer = false;
    showDrawPanel('result');
    document.getElementById('draw-drawer-tools').classList.add('hidden');
    document.getElementById('draw-tools-bar').classList.add('hidden');
    document.getElementById('draw-guess-area').classList.add('hidden');
    document.getElementById('draw-round-result').innerHTML = `
        <h3><span class="material-symbols-outlined" style="font-size:24px;color:#ffd43b;vertical-align:text-bottom;">timer</span> Hết giờ lượt vẽ!</h3>
        <div class="reveal-word">Từ khóa: ${escapeHtml(data.word).toUpperCase()}</div>
    `;
    document.getElementById('draw-info').innerHTML = '<div style="color:var(--text-muted);">Đang chuẩn bị lượt tiếp theo...</div>';
    renderDrawScores(data.scores);
});

socket.on('drawWaitingForDrawer', (data) => {
    showDrawPanel('waiting');
    document.getElementById('draw-guess-area').classList.add('hidden');
    renderDrawUserList(data.users);
    renderDrawScores(data.scores);
    document.getElementById('draw-info').innerHTML = '<div style="color:var(--text-muted);">👆 Chọn artist cho lượt tiếp theo!</div>';
    document.getElementById('draw-timer').textContent = '--';
    const badge = document.querySelector('.draw-timer-badge');
    if (badge) badge.classList.remove('urgent');
});


socket.on('drawRandomPickAnimation', (data) => {
    showDrawPanel('random');
    document.getElementById('draw-info').innerHTML = '<div>Đang tìm kiếm người may mắn...</div>';
    const nameEl = document.getElementById('draw-random-name');
    const users = data.users;
    const winner = users.find(u => u.id === data.winnerId);

    let i = 0;
    const interval = setInterval(() => {
        const u = users[i % users.length];
        nameEl.textContent = u.name;
        nameEl.style.color = u.nameColor || 'var(--text-main)';

        nameEl.classList.remove('draw-random-name');
        void nameEl.offsetWidth;
        nameEl.classList.add('draw-random-name');
        i++;
    }, 100);

    setTimeout(() => {
        clearInterval(interval);
        if (winner) {
            nameEl.textContent = winner.name;
            nameEl.style.color = winner.nameColor || 'var(--accent)';
        }
    }, 2500);
});


socket.on('drawUsersUpdate', (users) => {
    if (drawGameActive && document.getElementById('draw-waiting-panel') && !document.getElementById('draw-waiting-panel').classList.contains('hidden')) {
        renderDrawUserList(users);
    }
});


socket.on('drawGameEnded', () => {
    drawGameActive = false; amIDrawer = false;
    document.getElementById('draw-game-overlay').classList.add('hidden');
    document.getElementById('draw-admin-tools-header').classList.add('hidden');
    document.getElementById('draw-drawer-tools').classList.add('hidden');
});


socket.on('drawCanvasHistory', (history) => {
    resizeDrawCanvas();
    history.forEach(s => drawLine(s.x0, s.y0, s.x1, s.y1, s.color, s.size));
});


function sendDrawGuess() {
    if (drawGuessedCorrectly) return;
    const input = document.getElementById('draw-guess-input');
    const guess = input.value.trim();
    if (!guess) return;
    socket.emit('sendMessage', guess);
    input.value = '';
    input.focus();
}


(function () {
    const origHandler = socket.listeners('newMessage').find(f => true);
    socket.on('newMessage', (data) => {
        if (drawGameActive && data.role === 'system' && data.name === 'Trò chơi 🎨' && data.text.includes(myUsername) && data.text.includes('đoán đúng')) {
            drawGuessedCorrectly = true;
            const fb = document.getElementById('draw-guess-feedback');
            fb.textContent = '✅ Bạn đã đoán đúng!';
            fb.className = 'draw-guess-feedback correct';
            document.getElementById('draw-guess-input').disabled = true;
            document.getElementById('draw-guess-input').placeholder = 'Đã đoán đúng! 🎉';
        }
    });
})();

let myChessSide = null;
let currentChessGame = null;
let localChess = new Chess();
let chessSelectedSquare = null;

const pieceUnicode = {
    'p': '♟', 'n': '♞', 'b': '♝', 'r': '♜', 'q': '♛', 'k': '♚'
};

function openChessGame() {
    document.getElementById('chess-game-overlay').classList.remove('hidden');
    setTimeout(() => { if (window.LiquidGlass) window.LiquidGlass.refresh(); }, 50);
}
function closeChessGame() { document.getElementById('chess-game-overlay').classList.add('hidden'); }

function sendChessChallenge() {
    const targetId = document.getElementById('chess-challenge-target').value;
    if (!targetId) { alert('Vui lòng chọn một đối thủ để thách đấu!'); return; }
    socket.emit('chessChallenge', targetId);
}
function leaveChess() { socket.emit('chessLeave'); }

let currentChallengerId = null;
socket.on('chessChallengeReceived', ({ challengerId, challengerName }) => {
    currentChallengerId = challengerId;
    document.getElementById('chess-challenger-name').innerText = challengerName;
    document.getElementById('chess-challenge-modal').classList.remove('hidden');
    setTimeout(() => { if (window.LiquidGlass) window.LiquidGlass.refresh(); }, 50);
});

function respondChessChallenge(accept) {
    document.getElementById('chess-challenge-modal').classList.add('hidden');
    if (currentChallengerId) {
        socket.emit('chessChallengeRespond', { challengerId: currentChallengerId, accept });
        if (accept) openChessGame();
        currentChallengerId = null;
    }
}

socket.on('activeUsersList', (users) => {
    ['chess-challenge-target', 'caro-challenge-target', 'xiangqi-challenge-target'].forEach(id => {
        const select = document.getElementById(id);
        if (select) {
            const prevVal = select.value;
            select.innerHTML = '<option value="">-- Chọn đối thủ --</option>';
            users.forEach(u => {
                if (u.id !== socket.id) {
                    const opt = document.createElement('option');
                    opt.value = u.id;
                    opt.innerText = u.name;
                    select.appendChild(opt);
                }
            });
            if (Array.from(select.options).some(o => o.value === prevVal)) {
                select.value = prevVal;
            }
        }
    });
});

function onChessSquareClick(square) {
    if (!currentChessGame || currentChessGame.winner) return;
    if (myChessSide !== (localChess.turn() === 'w' ? 'W' : 'B')) return;

    const piece = localChess.get(square);

    if (chessSelectedSquare) {

        const move = localChess.move({
            from: chessSelectedSquare,
            to: square,
            promotion: 'q'
        });

        if (move) {

            chessSelectedSquare = null;
            let winner = null;
            if (localChess.in_checkmate()) winner = localChess.turn() === 'w' ? 'b' : 'w';
            else if (localChess.in_draw() || localChess.in_stalemate()) winner = 'd';

            socket.emit('chessMove', { fen: localChess.fen(), winner });
            renderChessBoard();
        } else {

            if (piece && piece.color === localChess.turn()) {
                chessSelectedSquare = square;
                renderChessBoard();
            } else {
                chessSelectedSquare = null;
                renderChessBoard();
            }
        }
    } else {
        if (piece && piece.color === localChess.turn()) {
            chessSelectedSquare = square;
            renderChessBoard();
        }
    }
}

function renderChessBoard() {
    const boardEl = document.getElementById('chess-board');
    boardEl.innerHTML = '';


    const ranks = myChessSide === 'B' ? ['1', '2', '3', '4', '5', '6', '7', '8'] : ['8', '7', '6', '5', '4', '3', '2', '1'];
    const files = myChessSide === 'B' ? ['h', 'g', 'f', 'e', 'd', 'c', 'b', 'a'] : ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];


    let validMoves = [];
    if (chessSelectedSquare) {
        validMoves = localChess.moves({ square: chessSelectedSquare, verbose: true }).map(m => m.to);
    }

    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            const square = files[c] + ranks[r];
            const cell = document.createElement('div');
            cell.className = 'chess-square ' + ((r + c) % 2 === 0 ? 'light' : 'dark');
            if (square === chessSelectedSquare) cell.classList.add('selected');
            if (validMoves.includes(square)) cell.classList.add('highlight');

            const piece = localChess.get(square);
            if (piece) {
                cell.innerText = pieceUnicode[piece.type];
                if (piece.color === 'w') {
                    cell.style.color = '#ffffff';
                    cell.style.textShadow = '0 1px 4px rgba(0,0,0,0.8), 0 0 2px rgba(0,0,0,0.8)';
                } else {
                    cell.style.color = '#000000';
                    cell.style.textShadow = '0 1px 2px rgba(255,255,255,0.4)';
                }
            }

            cell.onclick = () => onChessSquareClick(square);
            boardEl.appendChild(cell);
        }
    }
}

socket.on('chessUpdate', (game) => {
    currentChessGame = game;
    myChessSide = (game.playerW === socket.id) ? 'W' : (game.playerB === socket.id ? 'B' : null);
    localChess.load(game.fen);
    chessSelectedSquare = null;

    const isPlaying = game.playerW || game.playerB;

    document.getElementById('chess-challenge-target').classList.toggle('hidden', isPlaying || myChessSide !== null);
    document.getElementById('btn-send-challenge').classList.toggle('hidden', isPlaying || myChessSide !== null);
    document.getElementById('btn-leave-chess').classList.toggle('hidden', myChessSide === null && myRole !== 'admin');

    document.getElementById('chess-board-wrapper').classList.toggle('hidden', !isPlaying);

    let status = '';
    if (game.winner) {
        if (game.winner === 'd') status = `🤝 TRẬN HÒA!`;
        else status = `🎉 <span style="color: ${game.winner === 'w' ? '#fff' : '#aaa'};">${game.winner === 'w' ? game.playerWName : game.playerBName} (${game.winner === 'w' ? 'Trắng' : 'Đen'})</span> ĐÃ CHIẾN THẮNG!`;
    } else if (!game.playerW || !game.playerB) {
        status = `Chọn một đối thủ trong phòng để Thách đấu Cờ Vua<br><span style="font-size: 13px; color: var(--text-muted); font-weight: 400; display: inline-block; margin-top: 8px;">Khán giả có thể theo dõi trực tiếp trận đấu</span>`;
    } else {
        const turnStr = localChess.turn() === 'w' ? 'W' : 'B';
        const isMyTurn = myChessSide === turnStr;
        status = `Lượt của: <span style="color: ${turnStr === 'W' ? '#fff' : '#aaa'};">${turnStr === 'W' ? game.playerWName : game.playerBName} (${turnStr === 'W' ? 'Trắng' : 'Đen'})</span> ${isMyTurn ? '(Đến lượt bạn!)' : ''}`;
    }
    document.getElementById('chess-status').innerHTML = status;

    renderChessBoard();
});


let currentLyricData = null;
let lyricInterval = null;
let parsedLyrics = [];
let lrcSearchResults = [];
let currentLrcIndex = 0;

let currentLyricTitle = '';
let lyricRequestId = 0;
const LYRIC_OVERRIDE_KEY = 'musiclive_lyric_overrides';

function stripDiacritics(s) {
    return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');
}

function normalizeLyricKey(s) {
    return stripDiacritics(s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function getLyricOverrides() {
    try { return JSON.parse(localStorage.getItem(LYRIC_OVERRIDE_KEY) || '{}') || {}; } catch (_) { return {}; }
}

function saveLyricOverride(title, query) {
    try {
        const o = getLyricOverrides();
        o[normalizeLyricKey(title)] = query;
        localStorage.setItem(LYRIC_OVERRIDE_KEY, JSON.stringify(o));
    } catch (_) { }
}

const LYRIC_NOISE_RE = /\b(official\s*(music\s*)?(video|audio|mv|lyric\s*video|visualizer)?|music\s*video|lyrics?\s*video|lyrics?|audio|m\/v|mv|vietsub|engsub|eng\s*sub|karaoke|visualizer|full\s*(album|version)|4k|hd|1080p|studio\s*version|hq)\b/gi;

function lyricClean(s) {
    return String(s || '').replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
}

function lyricStripFeat(s) {
    return String(s || '').replace(/\b(ft|feat|featuring)\b\.?.*$/i, '').trim();
}

function lyricPrimaryArtist(s) {
    return String(s || '').split(/\s*(?:,|&|\bx\b|\bft\b\.?|\bfeat\b\.?|\bfeaturing\b|\bvà\b|\band\b)\s*/i)[0].trim();
}

// Tách tiêu đề YouTube thành các phần: "Ca sĩ - Tên bài | Album ..." và bản đã làm sạch
function parseLyricTitle(title) {
    const t = String(title || '')
        .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, ' ')
        .replace(/\(.*?\)|\[.*?\]|\{.*?\}|【.*?】|「.*?」|『.*?』/g, ' ')
        .replace(LYRIC_NOISE_RE, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    const parts = t.split(/\s+[-–—:]\s+|\s*[|｜~]\s*/)
        .map(p => p.replace(/["'“”‘’]/g, '').trim())
        .filter(Boolean);
    return { parts, base: lyricClean(parts.join(' ')) };
}

// Tạo danh sách truy vấn LRCLIB từ chính xác -> nới lỏng dần
function buildLyricQueries(title) {
    const { parts, base } = parseLyricTitle(title);
    const list = [];
    const seen = new Set();
    const add = (params) => {
        const clean = {};
        Object.keys(params).forEach(k => { if (params[k]) clean[k] = params[k]; });
        if (!Object.keys(clean).length) return;
        const k = JSON.stringify(clean);
        if (seen.has(k)) return;
        seen.add(k);
        list.push(clean);
    };

    if (parts.length >= 2) {
        const artist = lyricPrimaryArtist(parts[0]);
        const track = lyricStripFeat(parts[1]);
        add({ track_name: track, artist_name: artist });
        add({ q: lyricClean(`${artist} ${track}`) });
        add({ q: base });
        // Trường hợp tiêu đề dạng "Tên bài - Ca sĩ"
        add({ track_name: lyricStripFeat(parts[0]), artist_name: lyricPrimaryArtist(parts[1]) });
        add({ q: lyricClean(track) });
        add({ q: lyricClean(lyricStripFeat(parts[0])) });
    } else {
        add({ q: base });
        add({ q: lyricClean(lyricStripFeat(base)) });
    }

    // Bản không dấu (nhiều bài trên LRCLIB lưu tên không dấu) và bản rút gọn
    list.slice().forEach(p => {
        if (p.q) add({ q: stripDiacritics(p.q) });
        if (p.track_name) add({ track_name: stripDiacritics(p.track_name), artist_name: p.artist_name ? stripDiacritics(p.artist_name) : undefined });
    });
    const words = base.split(' ');
    if (words.length > 4) add({ q: words.slice(0, 4).join(' ') });

    return list.slice(0, 10);
}

async function lrclibSearch(params) {
    const res = await fetch(`https://lrclib.net/api/search?${new URLSearchParams(params).toString()}`);
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data.filter(i => i && (i.syncedLyrics || i.plainLyrics)) : [];
}

// Kết quả có tên bài khớp với tiêu đề video không (tránh lấy nhầm lời bài khác)
function isLyricRelevant(item, titleKey) {
    const tn = normalizeLyricKey(item.trackName || item.name || '');
    if (!tn) return false;
    if (titleKey.includes(tn)) return true;
    const tokens = tn.split(' ').filter(w => w.length > 1);
    if (!tokens.length) return false;
    const titleWords = titleKey.split(' ');
    const hit = tokens.filter(w => titleWords.includes(w)).length;
    return hit / tokens.length >= 0.6;
}

function pickBestLyric(results, videoDuration) {
    let found = null;
    if (videoDuration > 0) {
        let minDiff = Infinity;
        for (const item of results) {
            if (item.syncedLyrics && item.duration) {
                const diff = Math.abs(item.duration - videoDuration);
                if (diff < minDiff) { minDiff = diff; found = item; }
            }
        }
    }
    if (!found) found = results.find(item => item.syncedLyrics);
    if (!found && results.length > 0) found = results[0];
    return found;
}

function renderLyricNotFound(title, message) {
    lrcSearchResults = [];
    stopLyricSync();
    const { parts } = parseLyricTitle(title || currentLyricTitle);
    const defaultQuery = parts.slice(0, 2).join(' - ');
    document.getElementById('lyric-content').innerHTML = `
        <div class="lyric-loading">${escapeHtml(message || 'Không tìm thấy lời bài hát')}</div>
        <form class="lyric-manual-form" onsubmit="return submitManualLyricSearch(event)">
            <input type="text" id="lyric-manual-input" value="${escapeHtml(defaultQuery)}" placeholder="Nhập: tên bài hát - ca sĩ" autocomplete="off">
            <button type="submit">Tìm lời</button>
        </form>
        <div class="lyric-manual-hint">Thử nhập tên bài + ca sĩ (có hoặc không dấu). Kết quả đúng sẽ được nhớ cho bài này.</div>`;
}

function submitManualLyricSearch(e) {
    if (e && e.preventDefault) e.preventDefault();
    const input = document.getElementById('lyric-manual-input');
    const q = input ? input.value.trim() : '';
    if (q) fetchLyrics(currentLyricTitle, { manualQuery: q });
    return false;
}

function promptManualLyricSearch() {
    const { parts } = parseLyricTitle(currentLyricTitle);
    const q = prompt('Nhập tên bài hát (và ca sĩ) để tìm lời trên LRCLIB:', parts.slice(0, 2).join(' - '));
    if (q && q.trim()) fetchLyrics(currentLyricTitle, { manualQuery: q.trim() });
}

async function fetchLyrics(title, opts = {}) {
    const reqId = ++lyricRequestId;
    if (title) currentLyricTitle = title;
    title = title || currentLyricTitle || '';
    document.getElementById('lyric-box').classList.remove('hidden');
    document.getElementById('lyric-content').innerHTML = '<div class="lyric-loading">Đang tìm lời bài hát...</div>';
    const reportBtn = document.getElementById('lyric-report-btn');
    if (reportBtn) reportBtn.classList.add('hidden');

    try {
        const manualQuery = (opts.manualQuery || '').trim();
        let queries = [];
        if (manualQuery) {
            queries.push({ params: { q: manualQuery }, trusted: true });
            const plain = stripDiacritics(manualQuery);
            if (plain !== manualQuery) queries.push({ params: { q: plain }, trusted: true });
        } else {
            const saved = getLyricOverrides()[normalizeLyricKey(title)];
            if (saved) queries.push({ params: { q: saved }, trusted: true });
            buildLyricQueries(title).forEach(p => queries.push({ params: p, trusted: false }));
        }

        console.log('--- LYRIC SEARCH ---', title, queries.map(q => q.params));

        const titleKey = normalizeLyricKey(title);
        const collected = [];
        const loose = [];
        const seenIds = new Set();

        for (const query of queries) {
            let results = [];
            try {
                results = await lrclibSearch(query.params);
            } catch (err) {
                console.warn('LRCLIB query failed:', query.params, err);
            }
            if (reqId !== lyricRequestId) return;

            for (const item of results) {
                const key = item.id != null ? item.id : `${item.trackName}|${item.artistName}|${item.duration}`;
                if (seenIds.has(key)) continue;
                seenIds.add(key);
                if (query.trusted || isLyricRelevant(item, titleKey)) collected.push(item);
                else loose.push(item);
            }
            // Dừng khi đã có bản lyric đồng bộ phù hợp
            if (collected.some(i => i.syncedLyrics)) break;
        }

        lrcSearchResults = collected.length ? collected : loose.slice(0, 10);
        console.log('Lyric results:', lrcSearchResults.length);

        if (!lrcSearchResults.length) {
            renderLyricNotFound(title);
            return;
        }

        let videoDuration = 0;
        for (let i = 0; i < 10; i++) {
            if (player && typeof player.getDuration === 'function') {
                videoDuration = player.getDuration();
                if (videoDuration > 0) break;
            }
            await new Promise(r => setTimeout(r, 150));
        }
        if (reqId !== lyricRequestId) return;

        const found = pickBestLyric(lrcSearchResults, videoDuration);
        if (found) {
            currentLrcIndex = Math.max(0, lrcSearchResults.indexOf(found));
            applyLyricItem(found);
            if (manualQuery) {
                saveLyricOverride(title, manualQuery);
                showToastNotification('✅ Đã tìm thấy lời bài hát và ghi nhớ cho bài này');
            }
        } else {
            renderLyricNotFound(title);
        }
    } catch (e) {
        console.error('Lỗi khi tải lyric', e);
        if (reqId !== lyricRequestId) return;
        renderLyricNotFound(title, 'Lỗi khi tải lời bài hát');
    }
}

function applyLyricItem(item) {
    const reportBtn = document.getElementById('lyric-report-btn');
    if (reportBtn) {
        reportBtn.classList.remove('hidden');
    }

    if (item.syncedLyrics) {
        parseLyrics(item.syncedLyrics);
        startLyricSync();
    } else if (item.plainLyrics) {
        document.getElementById('lyric-content').innerHTML = `<div style="white-space: pre-line; color: rgba(255,255,255,0.7); font-size: 16px; padding: 20px 0; line-height: 1.6;">${item.plainLyrics}</div>`;
        stopLyricSync();
    } else {
        document.getElementById('lyric-content').innerHTML = '<div class="lyric-loading">Không có dữ liệu lời bài hát</div>';
        stopLyricSync();
    }
}

async function switchToNextLyric() {
    const currentTitle = document.getElementById('music-title')?.textContent || 'Bài hát';

    if (lrcSearchResults && lrcSearchResults.length > 1) {
        currentLrcIndex = (currentLrcIndex + 1) % lrcSearchResults.length;
        const item = lrcSearchResults[currentLrcIndex];
        applyLyricItem(item);

        const trackInfo = (item.trackName || '') + (item.artistName ? ' - ' + item.artistName : '');
        const syncStatus = item.syncedLyrics ? 'Có đồng bộ' : 'Lời chay';
        showToastNotification(`🔄 Đã đổi bản lyric (${currentLrcIndex + 1}/${lrcSearchResults.length}): ${trackInfo} [${syncStatus}]`);
    } else {
        showToastNotification(`⚠️ Đã gửi báo cáo lệch lyric bài "${currentTitle}"! Cảm ơn bạn.`);
        try {
            const supabaseClient = supabase.createClient(SUPABASE_FEEDBACK_URL, SUPABASE_FEEDBACK_KEY);
            await supabaseClient.from('web_feedback').insert([{
                username: myUsername || 'Ẩn danh',
                type: 'bao_loi',
                content: `[TỰ ĐỘNG BÁO LỆCH LYRIC] Bài hát: "${currentTitle}" bị lệch hoặc thiếu lời.`,
                created_at: new Date().toISOString()
            }]);
            setTimeout(() => loadFeedbackHistory(), 500);
        } catch (e) {
            console.error('Auto report lyric error:', e);
        }
    }
}

function parseLyrics(lrc) {
    const lines = lrc.split('\n');
    parsedLyrics = [];
    let html = '';

    lines.forEach((line, index) => {
        const match = line.match(/\[(\d{2}):(\d{2})\.(\d{2,3})\](.*)/);
        if (match) {
            const min = parseInt(match[1]);
            const sec = parseInt(match[2]);
            const ms = parseInt(match[3].padEnd(3, '0'));
            const time = min * 60 + sec + ms / 1000;
            const text = match[4].trim();
            if (text) {
                parsedLyrics.push({ time, text, index: parsedLyrics.length });
                html += `<div class="lyric-line" id="lyric-line-${parsedLyrics.length - 1}" onclick="seekLyric(${time})">${text}</div>`;
            }
        }
    });

    if (parsedLyrics.length === 0) {
        document.getElementById('lyric-content').innerHTML = '<div class="lyric-loading">Không thể đồng bộ lời bài hát</div>';
    } else {
        document.getElementById('lyric-content').innerHTML = html;
    }
}

function canCurrentUserSeekVideo() {
    return typeof myRole !== 'undefined' && (myRole === 'admin' || myRole === 'premium');
}

function seekLyric(time) {
    if (canCurrentUserSeekVideo() && player && typeof player.seekTo === 'function') {
        player.seekTo(time, true);
        socket.emit('adminPlay', time);
    }
}

function seekSpotifyTimeline(event) {
    if (!canCurrentUserSeekVideo()) {
        if (typeof showToastNotification === 'function') {
            showToastNotification('👑 Chỉ tài khoản Premium hoặc Admin mới có quyền tua video!');
        }
        return;
    }
    const track = document.getElementById('sp-timeline-track');
    if (!track || !player || typeof player.getDuration !== 'function' || typeof player.seekTo !== 'function') return;
    const dur = player.getDuration() || 0;
    if (dur <= 0) return;
    const rect = track.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
    const targetTime = ratio * dur;
    player.seekTo(targetTime, true);
    socket.emit('adminPlay', targetTime);
}

function seekSpotifyByDelta(deltaSeconds) {
    if (!canCurrentUserSeekVideo()) {
        if (typeof showToastNotification === 'function') {
            showToastNotification('👑 Chỉ tài khoản Premium hoặc Admin mới có quyền tua video!');
        }
        return;
    }
    if (!player || typeof player.getCurrentTime !== 'function' || typeof player.seekTo !== 'function') return;
    const cur = player.getCurrentTime() || 0;
    const dur = typeof player.getDuration === 'function' ? (player.getDuration() || 0) : 0;
    let targetTime = Math.max(0, cur + deltaSeconds);
    if (dur > 0) targetTime = Math.min(dur, targetTime);
    player.seekTo(targetTime, true);
    socket.emit('adminPlay', targetTime);
}

(function bindSpotifyTimelineScrub() {
    const track = document.getElementById('sp-timeline-track');
    if (!track) return;
    let scrubbing = false;
    const scrubAt = (clientX) => {
        if (!canCurrentUserSeekVideo()) return;
        if (!player || typeof player.getDuration !== 'function' || typeof player.seekTo !== 'function') return;
        const dur = player.getDuration() || 0;
        if (dur <= 0) return;
        const rect = track.getBoundingClientRect();
        const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
        const t = ratio * dur;
        const fill = document.getElementById('sp-timeline-fill');
        if (fill) fill.style.width = (ratio * 100).toFixed(2) + '%';
        player.seekTo(t, true);
        socket.emit('adminPlay', t);
    };
    track.addEventListener('pointerdown', (e) => {
        if (!canCurrentUserSeekVideo()) return;
        scrubbing = true;
        try { track.setPointerCapture(e.pointerId); } catch (_) {}
        scrubAt(e.clientX);
    });
    track.addEventListener('pointermove', (e) => {
        if (!scrubbing) return;
        scrubAt(e.clientX);
    });
    const endScrub = () => { scrubbing = false; };
    track.addEventListener('pointerup', endScrub);
    track.addEventListener('pointercancel', endScrub);
})();

function startLyricSync() {
    stopLyricSync();
    let lastScrolledIndex = -1;
    lyricInterval = setInterval(() => {
        if (!player || typeof player.getCurrentTime !== 'function') return;
        const currentTime = player.getCurrentTime();

        let activeIndex = -1;
        for (let i = 0; i < parsedLyrics.length; i++) {
            if (currentTime >= parsedLyrics[i].time) {
                activeIndex = i;
            } else {
                break;
            }
        }

        if (activeIndex !== -1 && activeIndex !== lastScrolledIndex) {
            lastScrolledIndex = activeIndex;

            const allLines = document.querySelectorAll('.lyric-line');
            allLines.forEach((el, idx) => {
                el.classList.remove('active');
                if (idx < activeIndex) {
                    el.classList.add('passed');
                } else {
                    el.classList.remove('passed');
                }
            });

            const target = document.getElementById(`lyric-line-${activeIndex}`);

            if (target) {
                target.classList.add('active');
                target.classList.remove('passed');
                const box = document.getElementById('lyric-box');
                if (box) {
                    const boxHeight = box.clientHeight;
                    const targetTop = target.offsetTop;
                    const targetHeight = target.offsetHeight;
                    const scrollTo = targetTop - (boxHeight / 2) + (targetHeight / 2);
                    box.scrollTo({
                        top: Math.max(0, scrollTo),
                        behavior: 'smooth'
                    });
                }
            }
        }
    }, 150);
}

function stopLyricSync() {
    if (lyricInterval) {
        clearInterval(lyricInterval);
        lyricInterval = null;
    }
}

let myCaroSide = null;
let currentCaroGame = null;

function initCaroBoard() {
    const boardEl = document.getElementById('caro-board');
    boardEl.innerHTML = '';
    for (let r = 0; r < 15; r++) {
        for (let c = 0; c < 15; c++) {
            const cell = document.createElement('div');
            cell.className = 'caro-cell';
            cell.style.display = 'flex';
            cell.style.alignItems = 'center';
            cell.style.justifyContent = 'center';
            cell.style.fontSize = '22px';
            cell.style.cursor = 'pointer';
            cell.style.userSelect = 'none';
            cell.id = `caro-cell-${r}-${c}`;
            cell.onclick = () => caroMove(r, c);
            boardEl.appendChild(cell);
        }
    }
}

function openCaroGame() {
    document.getElementById('caro-game-overlay').classList.remove('hidden');
    setTimeout(() => { if (window.LiquidGlass) window.LiquidGlass.refresh(); }, 50);
}
function closeCaroGame() { document.getElementById('caro-game-overlay').classList.add('hidden'); }

function sendCaroChallenge() {
    const targetId = document.getElementById('caro-challenge-target').value;
    if (!targetId) { alert('Vui lòng chọn một đối thủ để thách đấu!'); return; }
    socket.emit('caroChallenge', targetId);
}
function leaveCaro() { socket.emit('caroLeave'); }

let currentCaroChallengerId = null;
socket.on('caroChallengeReceived', ({ challengerId, challengerName }) => {
    currentCaroChallengerId = challengerId;
    document.getElementById('caro-challenger-name').innerText = challengerName;
    document.getElementById('caro-challenge-modal').classList.remove('hidden');
    setTimeout(() => { if (window.LiquidGlass) window.LiquidGlass.refresh(); }, 50);
});

function respondCaroChallenge(accept) {
    document.getElementById('caro-challenge-modal').classList.add('hidden');
    if (currentCaroChallengerId) {
        socket.emit('caroChallengeRespond', { challengerId: currentCaroChallengerId, accept });
        if (accept) openCaroGame();
        currentCaroChallengerId = null;
    }
}

function caroMove(r, c) {
    if (!currentCaroGame || currentCaroGame.winner) return;
    if (myCaroSide !== currentCaroGame.turn) return;
    if (currentCaroGame.board[r][c] !== null) return;
    socket.emit('caroMove', { row: r, col: c });
}

function updateCaroUI(game) {
    currentCaroGame = game;
    myCaroSide = (game.playerX === socket.id) ? 'X' : (game.playerO === socket.id ? 'O' : null);

    const isPlaying = game.playerX || game.playerO;

    document.getElementById('caro-challenge-target').classList.toggle('hidden', isPlaying || myCaroSide !== null);
    document.getElementById('btn-send-caro-challenge').classList.toggle('hidden', isPlaying || myCaroSide !== null);
    document.getElementById('btn-leave-caro').classList.toggle('hidden', myCaroSide === null && myRole !== 'admin');

    document.getElementById('caro-board-wrapper').classList.toggle('hidden', !isPlaying);

    let status = '';
    if (game.winner) {
        status = `🎉 <span style="color: ${game.winner === 'X' ? '#ff4757' : '#1e90ff'};">${game.winner === 'X' ? game.playerXName : game.playerOName} (${game.winner})</span> ĐÃ CHIẾN THẮNG!`;
    } else if (!game.playerX || !game.playerO) {
        status = `Chọn một đối thủ trong phòng để Thách đấu Cờ Caro<br><span style="font-size: 13px; color: var(--text-muted); font-weight: 400; display: inline-block; margin-top: 8px;">Khán giả có thể theo dõi trực tiếp trận đấu</span>`;
    } else {
        const isMyTurn = myCaroSide === game.turn;
        status = `Lượt của: <span style="color: ${game.turn === 'X' ? '#ff4757' : '#1e90ff'};">${game.turn === 'X' ? game.playerXName : game.playerOName} (${game.turn})</span> ${isMyTurn ? '(Đến lượt bạn!)' : ''}`;
    }
    document.getElementById('caro-status').innerHTML = status;

    for (let r = 0; r < 15; r++) {
        for (let c = 0; c < 15; c++) {
            const cell = document.getElementById(`caro-cell-${r}-${c}`);
            if (cell) {
                const val = game.board[r][c];
                cell.innerText = val === 'X' ? '✕' : (val === 'O' ? '〇' : '');
                cell.className = 'caro-cell' + (val === 'X' ? ' x-cell' : (val === 'O' ? ' o-cell' : ''));
            }
        }
    }
}
socket.on('caroUpdate', updateCaroUI);

initCaroBoard();

// --- XIANGQI GAME (Cờ Tướng) ---
let myXiangqiSide = null;
let currentXiangqiGame = null;
let xiangqiSelected = null;

function renderXiangqiBoard(game) {
    const boardEl = document.getElementById('xiangqi-board');
    boardEl.innerHTML = '';

    for (let r = 0; r < 10; r++) {
        for (let c = 0; c < 9; c++) {
            const cell = document.createElement('div');
            cell.style.width = '40px'; cell.style.height = '40px';
            cell.style.border = '1px solid #c9a67f';
            cell.style.position = 'relative'; cell.style.display = 'flex';
            cell.style.alignItems = 'center'; cell.style.justifyContent = 'center';
            cell.onclick = () => onXiangqiClick(r, c);

            const piece = game.board[r][c];
            if (piece) {
                const isRed = piece.startsWith('r_');
                const type = piece.split('_')[1];
                const pieceEl = document.createElement('div');
                pieceEl.style.width = '34px'; pieceEl.style.height = '34px';
                pieceEl.style.borderRadius = '50%'; pieceEl.style.background = '#e3c498';
                pieceEl.style.border = `2px solid ${isRed ? '#d32f2f' : '#333'}`;
                pieceEl.style.color = isRed ? '#d32f2f' : '#333';
                pieceEl.style.fontWeight = 'bold'; pieceEl.style.display = 'flex';
                pieceEl.style.alignItems = 'center'; pieceEl.style.justifyContent = 'center';
                pieceEl.style.fontSize = '18px'; pieceEl.style.boxShadow = '2px 2px 4px rgba(0,0,0,0.3)';
                pieceEl.style.cursor = 'pointer';

                const labels = { 'r': isRed ? '俥' : '車', 'h': isRed ? '傌' : '馬', 'e': isRed ? '相' : '象', 'a': isRed ? '仕' : '士', 'k': isRed ? '帥' : '將', 'c': isRed ? '炮' : '砲', 'p': isRed ? '兵' : '卒' };
                pieceEl.innerText = labels[type];

                if (xiangqiSelected && xiangqiSelected.r === r && xiangqiSelected.c === c) {
                    pieceEl.style.background = '#a67c52'; pieceEl.style.color = '#fff';
                }
                cell.appendChild(pieceEl);
            }
            if (xiangqiSelected && !piece && (myXiangqiSide === game.turn)) {
                // simple dot for possible move
                const dot = document.createElement('div');
                dot.style.width = '10px'; dot.style.height = '10px'; dot.style.borderRadius = '50%'; dot.style.background = 'rgba(0,0,0,0.2)';
                cell.appendChild(dot);
            }
            boardEl.appendChild(cell);
        }
    }
}
function onXiangqiClick(r, c) {
    if (!currentXiangqiGame || currentXiangqiGame.winner || myXiangqiSide !== currentXiangqiGame.turn) return;
    const piece = currentXiangqiGame.board[r][c];

    if (xiangqiSelected) {
        if (piece && piece.startsWith(myXiangqiSide.toLowerCase() + '_')) {
            xiangqiSelected = { r, c };
            renderXiangqiBoard(currentXiangqiGame);
        } else {
            socket.emit('xiangqiMove', { from: xiangqiSelected, to: { r, c } });
            xiangqiSelected = null;
        }
    } else {
        if (piece && piece.startsWith(myXiangqiSide.toLowerCase() + '_')) {
            xiangqiSelected = { r, c };
            renderXiangqiBoard(currentXiangqiGame);
        }
    }
}

socket.on('xiangqiUpdate', (game) => {
    currentXiangqiGame = game;
    myXiangqiSide = (game.playerR === socket.id) ? 'R' : (game.playerB === socket.id ? 'B' : null);
    const isPlaying = game.playerR || game.playerB;

    document.getElementById('xiangqi-challenge-target').classList.toggle('hidden', isPlaying || myXiangqiSide !== null);
    document.getElementById('btn-send-xiangqi-challenge').classList.toggle('hidden', isPlaying || myXiangqiSide !== null);
    document.getElementById('btn-leave-xiangqi').classList.toggle('hidden', myXiangqiSide === null && myRole !== 'admin');
    document.getElementById('xiangqi-board-wrapper').classList.toggle('hidden', !isPlaying);

    let status = '';
    if (game.winner) status = `🎉 <span style="color: ${game.winner === 'R' ? '#d32f2f' : '#333'};">${game.winner === 'R' ? game.playerRName : game.playerBName}</span> ĐÃ CHIẾN THẮNG!`;
    else if (!game.playerR || !game.playerB) status = 'Chọn người thách đấu Cờ Tướng';
    else status = `Lượt của: <span style="color: ${game.turn === 'R' ? '#d32f2f' : '#333'};">${game.turn === 'R' ? game.playerRName : game.playerBName}</span> ${myXiangqiSide === game.turn ? '(Tới bạn!)' : ''}`;

    document.getElementById('xiangqi-status').innerHTML = status;
    if (isPlaying) renderXiangqiBoard(game);
});

function openXiangqiGame() {
    document.getElementById('xiangqi-game-overlay').classList.remove('hidden');
    setTimeout(() => { if (window.LiquidGlass) window.LiquidGlass.refresh(); }, 50);
}
function closeXiangqiGame() {
    document.getElementById('xiangqi-game-overlay').classList.add('hidden');
}
function sendXiangqiChallenge() {
    const target = document.getElementById('xiangqi-challenge-target').value;
    if (!target) return alert('Chọn một người để thách đấu!');
    socket.emit('xiangqiChallenge', target);
    document.getElementById('btn-send-xiangqi-challenge').classList.add('hidden');
    document.getElementById('btn-leave-xiangqi').classList.remove('hidden');
}
function respondXiangqiChallenge(accept) {
    document.getElementById('xiangqi-challenge-modal').classList.add('hidden');
    socket.emit('xiangqiChallengeRespond', { challengerId: window.currentXiangqiChallenger, accept });
    if (accept) openXiangqiGame();
}
function leaveXiangqi() {
    socket.emit('xiangqiLeave');
    document.getElementById('btn-leave-xiangqi').classList.add('hidden');
    document.getElementById('btn-send-xiangqi-challenge').classList.remove('hidden');
}

socket.on('xiangqiChallengeReceived', (data) => {
    window.currentXiangqiChallenger = data.challengerId;
    document.getElementById('xiangqi-challenger-name').innerText = data.challengerName;
    document.getElementById('xiangqi-challenge-modal').classList.remove('hidden');
    setTimeout(() => { if (window.LiquidGlass) window.LiquidGlass.refresh(); }, 50);
});

// --- UNO GAME ---
let currentUnoState = null;
socket.on('unoUpdate', (state) => {
    currentUnoState = state;
    document.getElementById('uno-players-list').innerText = state.players.map(p => `${p.name} (${p.handCount} lá)`).join(' - ');
    if (state.active || state.winner) {
        document.getElementById('uno-lobby').classList.add('hidden');
        document.getElementById('uno-board').classList.remove('hidden');

        const topCard = state.topDiscard;
        const discardEl = document.getElementById('uno-discard');
        if (topCard) {
            discardEl.style.background = topCard.color === 'black' ? '#222' : topCard.color;
            discardEl.innerText = topCard.value === 'skip' ? '⊘' : (topCard.value === 'reverse' ? '⇄' : topCard.value);
            discardEl.style.border = `4px solid ${state.currentColor === 'black' ? 'white' : state.currentColor}`;
        }

        let status = '';
        if (state.winner) status = `🎉 ${state.winner} ĐÃ THẮNG UNO!`;
        else {
            const p = state.players[state.turnIndex];
            status = `Lượt của: ${p.name}`;
            if (p.id === socket.id) status += ' (Tới bạn!)';
        }
        document.getElementById('uno-status').innerText = status;
    } else {
        document.getElementById('uno-lobby').classList.remove('hidden');
        document.getElementById('uno-board').classList.add('hidden');
    }
});

socket.on('unoHand', (hand) => {
    const handEl = document.getElementById('uno-hand');
    handEl.innerHTML = '';
    hand.forEach((card, idx) => {
        const c = document.createElement('div');
        c.style.width = '60px'; c.style.height = '90px';
        c.style.background = card.color === 'black' ? '#222' : card.color;
        c.style.border = '2px solid white'; c.style.borderRadius = '6px';
        c.style.display = 'flex'; c.style.alignItems = 'center'; c.style.justifyContent = 'center';
        c.style.color = 'white'; c.style.fontWeight = 'bold'; c.style.fontSize = '20px';
        c.style.cursor = 'pointer';
        c.innerText = card.value === 'skip' ? '⊘' : (card.value === 'reverse' ? '⇄' : card.value);
        c.onclick = () => socket.emit('unoPlayCard', idx);
        handEl.appendChild(c);
    });
});

function openUnoGame() {
    document.getElementById('uno-game-overlay').classList.remove('hidden');
    setTimeout(() => { if (window.LiquidGlass) window.LiquidGlass.refresh(); }, 50);
}
function closeUnoGame() {
    document.getElementById('uno-game-overlay').classList.add('hidden');
}
function joinUnoGame() {
    socket.emit('unoJoin');
    document.getElementById('uno-players-list').innerText = "Đang tham gia...";
}
function startUnoGame() {
    socket.emit('unoStart');
}
function drawUnoCard() {
    socket.emit('unoDraw');
}

function passUnoTurn() {
    socket.emit('unoPass');
}

// --- MINI PLAYER DRAG LOGIC ---
const miniPlayer = document.getElementById('player-container');
const dragHandle = document.createElement('div');
dragHandle.style.position = 'absolute';
dragHandle.style.top = '0';
dragHandle.style.left = '0';
dragHandle.style.width = '100%';
dragHandle.style.height = '32px';
dragHandle.style.cursor = 'move';
dragHandle.style.zIndex = '50';
dragHandle.style.background = 'linear-gradient(to bottom, rgba(0,0,0,0.6), transparent)';
dragHandle.style.display = 'none';
dragHandle.style.userSelect = 'none';
dragHandle.style.webkitUserSelect = 'none';
dragHandle.innerHTML = '<div style="width: 40px; height: 4px; background: rgba(255,255,255,0.5); border-radius: 2px; margin: 6px auto; pointer-events: none;"></div>';
dragHandle.addEventListener('dragstart', (e) => e.preventDefault());
miniPlayer.appendChild(dragHandle);

let isDraggingMini = false;
let miniDragX = 0;
let miniDragY = 0;
let initialMiniX = 0;
let initialMiniY = 0;
let dragStartX = 0;
let dragStartY = 0;
let untranslatedLeft = 0;
let untranslatedTop = 0;
let playerWidth = 0;
let playerHeight = 0;

// Load saved position from localStorage safely
try {
    const savedPos = localStorage.getItem('mini_player_pos');
    if (savedPos) {
        const parsed = JSON.parse(savedPos);
        if (typeof parsed.x === 'number' && typeof parsed.y === 'number' && isFinite(parsed.x) && isFinite(parsed.y)) {
            if (Math.abs(parsed.x) < window.innerWidth && Math.abs(parsed.y) < window.innerHeight) {
                miniDragX = parsed.x;
                miniDragY = parsed.y;
            } else {
                localStorage.removeItem('mini_player_pos');
            }
        }
    }
} catch (err) { }

function applyMiniPlayerSavedPos() {
    const leftCol = document.getElementById('left-column');
    if (!leftCol || !miniPlayer) return;
    const isFloating = leftCol.classList.contains('not-home') || leftCol.classList.contains('mobile-mini') || miniPlayer.classList.contains('is-mini-player');
    if (!isFloating) return;

    if (miniDragX || miniDragY) {
        miniPlayer.style.transform = `translate(${miniDragX}px, ${miniDragY}px)`;
    } else {
        miniPlayer.style.transform = '';
    }
    clampMiniPlayerPosition();
}

// Show handle & restore position in mini mode
const observer = new MutationObserver((mutations) => {
    mutations.forEach((m) => {
        if (m.attributeName === 'class') {
            const leftCol = document.getElementById('left-column');
            if (leftCol && (leftCol.classList.contains('not-home') || leftCol.classList.contains('mobile-mini'))) {
                if (dragHandle) dragHandle.style.display = 'block';
                requestAnimationFrame(() => {
                    requestAnimationFrame(() => {
                        applyMiniPlayerSavedPos();
                    });
                });
            } else {
                if (dragHandle) dragHandle.style.display = 'none';
                if (miniPlayer) miniPlayer.style.transform = '';
            }
        }
    });
});
if (document.getElementById('left-column')) {
    observer.observe(document.getElementById('left-column'), { attributes: true });
}

function resetMiniPlayerDrag() {
    miniDragX = 0;
    miniDragY = 0;
    if (miniPlayer) miniPlayer.style.transform = '';
    try {
        localStorage.removeItem('mini_player_pos');
    } catch (e) { }
}

function clampMiniPlayerPosition() {
    const leftCol = document.getElementById('left-column');
    if (!leftCol || !miniPlayer) return;
    const isFloating = leftCol.classList.contains('not-home') || leftCol.classList.contains('mobile-mini') || miniPlayer.classList.contains('is-mini-player');
    if (!isFloating) return;

    // Temporarily clear transform to get exact un-transformed rendered position
    const prevTransform = miniPlayer.style.transform;
    miniPlayer.style.transform = 'none';
    const rect = miniPlayer.getBoundingClientRect();
    miniPlayer.style.transform = prevTransform;

    if (!rect.width || !rect.height) return;

    const margin = 10;
    const isMobile = window.innerWidth <= 768;
    const topOffset = isMobile ? 56 : margin;
    const bottomBar = document.getElementById('spotify-bottom-bar');
    const bottomBarH = (bottomBar && !bottomBar.classList.contains('hidden') && bottomBar.offsetHeight > 0) ? bottomBar.offsetHeight : 80;
    const bottomOffset = bottomBarH + margin;

    // Element's untranslated left/top is rect.left/rect.top
    const minX = margin - rect.left;
    const maxX = window.innerWidth - rect.left - rect.width - margin;
    const minY = topOffset - rect.top;
    const maxY = window.innerHeight - rect.top - rect.height - bottomOffset;

    if (minX > maxX || minY > maxY) {
        miniDragX = 0;
        miniDragY = 0;
        miniPlayer.style.transform = '';
        return;
    }

    miniDragX = Math.min(Math.max(miniDragX, minX), maxX);
    miniDragY = Math.min(Math.max(miniDragY, minY), maxY);

    if (miniDragX === 0 && miniDragY === 0) {
        miniPlayer.style.transform = '';
    } else {
        miniPlayer.style.transform = `translate(${miniDragX}px, ${miniDragY}px)`;
    }
}
window.addEventListener('resize', clampMiniPlayerPosition);

dragHandle.addEventListener('mousedown', startMiniDrag);
dragHandle.addEventListener('touchstart', startMiniDrag, { passive: false });

const miniDragArea = document.getElementById('mini-player-drag-area');
if (miniDragArea) {
    miniDragArea.addEventListener('mousedown', startMiniDrag);
    miniDragArea.addEventListener('touchstart', startMiniDrag, { passive: false });
}

function startMiniDrag(e) {
    if (e.type === 'mousedown' && e.button !== 0) return;
    if (e.cancelable) e.preventDefault();
    isDraggingMini = true;
    dragHandle.style.height = '100%'; // cover full player to not lose mouse

    // Disable text selection globally while dragging
    document.body.style.userSelect = 'none';
    document.body.style.webkitUserSelect = 'none';
    if (window.getSelection) {
        window.getSelection().removeAllRanges();
    }

    const prevTransform = miniPlayer.style.transform;
    miniPlayer.style.transform = 'none';
    const rect = miniPlayer.getBoundingClientRect();
    miniPlayer.style.transform = prevTransform;

    playerWidth = rect.width;
    playerHeight = rect.height;
    untranslatedLeft = rect.left;
    untranslatedTop = rect.top;

    const clientX = e.type === 'touchstart' ? e.touches[0].clientX : e.clientX;
    const clientY = e.type === 'touchstart' ? e.touches[0].clientY : e.clientY;

    initialMiniX = miniDragX;
    initialMiniY = miniDragY;
    dragStartX = clientX;
    dragStartY = clientY;

    document.addEventListener('mousemove', onMiniDrag);
    document.addEventListener('mouseup', endMiniDrag);
    document.addEventListener('touchmove', onMiniDrag, { passive: false });
    document.addEventListener('touchend', endMiniDrag);
}

function onMiniDrag(e) {
    if (!isDraggingMini) return;
    if (e.cancelable) e.preventDefault();

    const clientX = e.type === 'touchmove' ? e.touches[0].clientX : e.clientX;
    const clientY = e.type === 'touchmove' ? e.touches[0].clientY : e.clientY;

    const dx = clientX - dragStartX;
    const dy = clientY - dragStartY;

    const targetX = initialMiniX + dx;
    const targetY = initialMiniY + dy;

    // Viewport boundaries
    const margin = 8;
    const isMobile = window.innerWidth <= 768;
    const topOffset = isMobile ? 56 : margin;
    const bottomBar = document.getElementById('spotify-bottom-bar');
    const bottomBarH = (bottomBar && !bottomBar.classList.contains('hidden') && bottomBar.offsetHeight > 0) ? bottomBar.offsetHeight : 80;
    const bottomOffset = bottomBarH + margin;

    const minX = margin - untranslatedLeft;
    const maxX = window.innerWidth - untranslatedLeft - playerWidth - margin;
    const minY = topOffset - untranslatedTop;
    const maxY = window.innerHeight - untranslatedTop - playerHeight - bottomOffset;

    miniDragX = Math.min(Math.max(targetX, minX), Math.max(minX, maxX));
    miniDragY = Math.min(Math.max(targetY, minY), Math.max(minY, maxY));

    miniPlayer.style.transform = `translate(${miniDragX}px, ${miniDragY}px)`;
}

function endMiniDrag() {
    isDraggingMini = false;
    dragHandle.style.height = '32px';

    // Restore text selection
    document.body.style.userSelect = '';
    document.body.style.webkitUserSelect = '';

    document.removeEventListener('mousemove', onMiniDrag);
    document.removeEventListener('mouseup', endMiniDrag);
    document.removeEventListener('touchmove', onMiniDrag);
    document.removeEventListener('touchend', endMiniDrag);

    // Save position to localStorage
    try {
        localStorage.setItem('mini_player_pos', JSON.stringify({ x: miniDragX, y: miniDragY }));
    } catch (e) { }
}

/* ==========================================================================
   USER BACKGROUND & INTERFACE SETTINGS SYSTEM
   ========================================================================== */

const DEFAULT_WEB_BG = '/assets/images/many-bunnies-bg.png';
const DEFAULT_CHAT_BG = '/assets/images/background-chat.jpeg';
const DEFAULT_LYRIC_BG = '/assets/images/background-chat.jpeg';

let userBgState = {
    web_bg: '',
    chat_bg: '',
    lyric_bg: '',
    top_tab_type: 'default',
    top_tab_url: ''
};

let pendingWebBg = '';
let pendingChatBg = '';
let pendingLyricBg = '';
let pendingTopTabType = 'default';
let pendingTopTabUrl = '';
let pendingWebBgFile = null;
let pendingChatBgFile = null;
let pendingLyricBgFile = null;

function applyUserBackgrounds(bgObj) {
    if (bgObj) {
        userBgState = {
            web_bg: bgObj.web_bg || '',
            chat_bg: bgObj.chat_bg || '',
            lyric_bg: bgObj.lyric_bg || '',
            top_tab_type: bgObj.top_tab_type || 'default',
            top_tab_url: bgObj.top_tab_url || ''
        };
    }

    const webBgUrl = userBgState.web_bg || DEFAULT_WEB_BG;
    const chatBgUrl = userBgState.chat_bg || DEFAULT_CHAT_BG;
    const lyricBgUrl = userBgState.lyric_bg || DEFAULT_LYRIC_BG;

    // Web background
    document.body.style.backgroundImage = `linear-gradient(rgba(28, 24, 34, 0.4), rgba(28, 24, 34, 0.4)), url('${webBgUrl}')`;

    // Chat background
    const chatBox = document.getElementById('chat-box-ui');
    if (chatBox) {
        chatBox.style.backgroundImage = `linear-gradient(rgba(12, 10, 16, 0.6), rgba(12, 10, 16, 0.6)), url('${chatBgUrl}')`;
    }

    // Lyric background
    const lyricBox = document.getElementById('lyric-box');
    if (lyricBox) {
        lyricBox.style.backgroundImage = `linear-gradient(rgba(15, 13, 11, 0.65), rgba(15, 13, 11, 0.65)), url('${lyricBgUrl}')`;
    }

    // Update Top Tab label & header according to top_tab_type
    updateTopTabNameInUI();

    // If top tab is active, refresh top view
    const topCol = document.getElementById('top-column');
    if (topCol && !topCol.classList.contains('hidden')) {
        loadTopNhac(true);
    }
}

async function loadUserBackgrounds(username) {
    if (!username) return;
    const cleanName = username.replace(' 😎', '').trim();

    // 1. LocalStorage cached version
    const cached = localStorage.getItem(`musiclive_bg_${cleanName}`);
    if (cached) {
        try {
            const bgData = JSON.parse(cached);
            applyUserBackgrounds(bgData);
        } catch (e) { }
    }

    // 2. Fetch via Socket
    if (socket && socket.connected) {
        socket.emit('getUserBackgrounds', { username: cleanName }, (res) => {
            if (res) {
                const bgData = {
                    web_bg: res.web_bg || '',
                    chat_bg: res.chat_bg || '',
                    lyric_bg: res.lyric_bg || '',
                    top_tab_type: res.top_tab_type || 'default',
                    top_tab_url: res.top_tab_url || ''
                };
                localStorage.setItem(`musiclive_bg_${cleanName}`, JSON.stringify(bgData));
                applyUserBackgrounds(bgData);
            }
        });
    }

    // 3. Fetch via Supabase Client fallback
    if (typeof supabase !== 'undefined' && supabase.createClient) {
        try {
            const supabaseClient = supabase.createClient('https://wnioetdrphkdylkoybsu.supabase.co', 'sb_publishable_p0VSduH3epzQVUdvAf2kPQ_aoWk_l1T');
            const { data, error } = await supabaseClient
                .from('user_backgrounds')
                .select('*')
                .eq('username', cleanName)
                .maybeSingle();

            if (data && !error) {
                const bgData = {
                    web_bg: data.web_bg || '',
                    chat_bg: data.chat_bg || '',
                    lyric_bg: data.lyric_bg || '',
                    top_tab_type: data.top_tab_type || 'default',
                    top_tab_url: data.top_tab_url || ''
                };
                localStorage.setItem(`musiclive_bg_${cleanName}`, JSON.stringify(bgData));
                applyUserBackgrounds(bgData);
            }
        } catch (err) {
            console.warn('Supabase fetch backgrounds error:', err);
        }
    }
}

function openSettingsModal() {
    const modal = document.getElementById('settings-modal');
    if (!modal) return;

    pendingWebBg = userBgState.web_bg || '';
    pendingChatBg = userBgState.chat_bg || '';
    pendingLyricBg = userBgState.lyric_bg || '';
    pendingTopTabType = userBgState.top_tab_type || 'default';
    pendingTopTabUrl = userBgState.top_tab_url || '';

    pendingWebBgFile = null;
    pendingChatBgFile = null;
    pendingLyricBgFile = null;

    document.getElementById('setting-web-bg-url').value = pendingWebBg;
    document.getElementById('setting-chat-bg-url').value = pendingChatBg;
    document.getElementById('setting-lyric-bg-url').value = pendingLyricBg;

    document.getElementById('setting-web-bg-file').value = '';
    document.getElementById('setting-chat-bg-file').value = '';
    document.getElementById('setting-lyric-bg-file').value = '';

    updateWebBgPreview(pendingWebBg);
    updateChatBgPreview(pendingChatBg);
    updateLyricBgPreview(pendingLyricBg);

    selectTopTabPreset(pendingTopTabType, false);
    const topUrlInput = document.getElementById('setting-top-tab-url');
    if (topUrlInput) topUrlInput.value = pendingTopTabUrl;

    modal.classList.remove('hidden');
    setTimeout(() => {
        if (window.LiquidGlass) window.LiquidGlass.refresh();
    }, 50);
}

function closeSettingsModal() {
    const modal = document.getElementById('settings-modal');
    if (modal) modal.classList.add('hidden');
}

function selectTopTabPreset(preset, updateUrlInput = true) {
    pendingTopTabType = preset;
    document.querySelectorAll('.top-tab-preset-btn').forEach(btn => {
        if (btn.getAttribute('data-preset') === preset) {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });

    const urlInput = document.getElementById('setting-top-tab-url');

    if (preset === 'spotify') {
        pendingTopTabUrl = 'https://open.spotify.com';
    } else if (preset === 'nct') {
        pendingTopTabUrl = 'https://www.nhaccuatui.com/';
    } else if (preset === 'default') {
        pendingTopTabUrl = '';
    } else if (preset === 'custom') {
        if (updateUrlInput && (!pendingTopTabUrl || PRESET_TOP_TAB_URLS.includes(pendingTopTabUrl))) {
            pendingTopTabUrl = '';
        }
    }

    if (updateUrlInput && urlInput) {
        urlInput.value = pendingTopTabUrl;
    }
}

function updateTopTabCustomUrl(url) {
    pendingTopTabUrl = (url || '').trim();
    if (pendingTopTabType !== 'custom') {
        pendingTopTabType = 'custom';
        document.querySelectorAll('.top-tab-preset-btn').forEach(btn => {
            if (btn.getAttribute('data-preset') === 'custom') {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });
    }
}

function updateWebBgPreview(url) {
    pendingWebBg = (url || '').trim();
    const box = document.getElementById('preview-web-bg');
    if (box) {
        box.style.backgroundImage = `url('${pendingWebBg || DEFAULT_WEB_BG}')`;
    }
}

function handleWebBgFileSelect(event) {
    const file = event.target.files[0];
    if (!file) return;
    pendingWebBgFile = file;
    const reader = new FileReader();
    reader.onload = (e) => {
        const box = document.getElementById('preview-web-bg');
        if (box) box.style.backgroundImage = `url('${e.target.result}')`;
    };
    reader.readAsDataURL(file);
}

function resetWebBgToDefault() {
    pendingWebBg = '';
    pendingWebBgFile = null;
    document.getElementById('setting-web-bg-url').value = '';
    document.getElementById('setting-web-bg-file').value = '';
    updateWebBgPreview('');
}

function updateChatBgPreview(url) {
    pendingChatBg = (url || '').trim();
    const box = document.getElementById('preview-chat-bg');
    if (box) {
        box.style.backgroundImage = `linear-gradient(rgba(12, 10, 16, 0.6), rgba(12, 10, 16, 0.6)), url('${pendingChatBg || DEFAULT_CHAT_BG}')`;
    }
}

function handleChatBgFileSelect(event) {
    const file = event.target.files[0];
    if (!file) return;
    pendingChatBgFile = file;
    const reader = new FileReader();
    reader.onload = (e) => {
        const box = document.getElementById('preview-chat-bg');
        if (box) box.style.backgroundImage = `linear-gradient(rgba(12, 10, 16, 0.6), rgba(12, 10, 16, 0.6)), url('${e.target.result}')`;
    };
    reader.readAsDataURL(file);
}

function resetChatBgToDefault() {
    pendingChatBg = '';
    pendingChatBgFile = null;
    document.getElementById('setting-chat-bg-url').value = '';
    document.getElementById('setting-chat-bg-file').value = '';
    updateChatBgPreview('');
}

function updateLyricBgPreview(url) {
    pendingLyricBg = (url || '').trim();
    const box = document.getElementById('preview-lyric-bg');
    if (box) {
        box.style.backgroundImage = `url('${pendingLyricBg || DEFAULT_LYRIC_BG}')`;
    }
}

function handleLyricBgFileSelect(event) {
    const file = event.target.files[0];
    if (!file) return;
    pendingLyricBgFile = file;
    const reader = new FileReader();
    reader.onload = (e) => {
        const box = document.getElementById('preview-lyric-bg');
        if (box) box.style.backgroundImage = `url('${e.target.result}')`;
    };
    reader.readAsDataURL(file);
}

function resetLyricBgToDefault() {
    pendingLyricBg = '';
    pendingLyricBgFile = null;
    document.getElementById('setting-lyric-bg-url').value = '';
    document.getElementById('setting-lyric-bg-file').value = '';
    updateLyricBgPreview('');
}

function resetAllBgsToDefault() {
    resetWebBgToDefault();
    resetChatBgToDefault();
    resetLyricBgToDefault();
    selectTopTabPreset('default');
}

async function uploadBgFileToSupabase(file) {
    if (!file) return '';
    try {
        const compressed = await compressImage(file, 1920, 1080, 0.85);
        const fileExt = compressed.name.split('.').pop() || 'jpg';
        const fileName = `bg_${Date.now()}_${Math.random().toString(36).substring(2, 7)}.${fileExt}`;

        if (typeof supabase !== 'undefined' && supabase.createClient) {
            const supabaseStorage = supabase.createClient('https://wnioetdrphkdylkoybsu.supabase.co', 'sb_publishable_p0VSduH3epzQVUdvAf2kPQ_aoWk_l1T');
            const { data, error } = await supabaseStorage.storage.from('chat_media').upload(fileName, compressed, {
                cacheControl: '3600',
                upsert: false
            });
            if (!error && data) {
                const { data: urlData } = supabaseStorage.storage.from('chat_media').getPublicUrl(fileName);
                if (urlData && urlData.publicUrl) return urlData.publicUrl;
            }
        }
    } catch (err) {
        console.warn('Upload background to Supabase Storage failed:', err);
    }

    return new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => resolve('');
        reader.readAsDataURL(file);
    });
}

async function saveUserSettings() {
    const saveBtn = document.getElementById('save-settings-btn');
    const originalBtnText = saveBtn ? saveBtn.innerHTML : '';
    if (saveBtn) {
        saveBtn.disabled = true;
        saveBtn.innerHTML = '<span class="material-symbols-outlined spin" style="font-size:18px;">sync</span> Đang lưu...';
    }

    try {
        let finalWebBg = pendingWebBg;
        let finalChatBg = pendingChatBg;
        let finalLyricBg = pendingLyricBg;

        if (pendingWebBgFile) {
            finalWebBg = await uploadBgFileToSupabase(pendingWebBgFile);
        }
        if (pendingChatBgFile) {
            finalChatBg = await uploadBgFileToSupabase(pendingChatBgFile);
        }
        if (pendingLyricBgFile) {
            finalLyricBg = await uploadBgFileToSupabase(pendingLyricBgFile);
        }

        const newBgState = {
            web_bg: finalWebBg,
            chat_bg: finalChatBg,
            lyric_bg: finalLyricBg,
            top_tab_type: pendingTopTabType,
            top_tab_url: pendingTopTabUrl
        };

        const cleanName = (myUsername || '').replace(' 😎', '').trim();

        if (cleanName) {
            localStorage.setItem(`musiclive_bg_${cleanName}`, JSON.stringify(newBgState));
        }

        if (socket && socket.connected) {
            socket.emit('saveUserBackgrounds', {
                username: cleanName,
                ...newBgState
            });
        }

        if (cleanName && typeof supabase !== 'undefined' && supabase.createClient) {
            try {
                const supabaseClient = supabase.createClient('https://wnioetdrphkdylkoybsu.supabase.co', 'sb_publishable_p0VSduH3epzQVUdvAf2kPQ_aoWk_l1T');
                await supabaseClient
                    .from('user_backgrounds')
                    .upsert({
                        username: cleanName,
                        web_bg: finalWebBg || null,
                        chat_bg: finalChatBg || null,
                        lyric_bg: finalLyricBg || null,
                        top_tab_type: pendingTopTabType || 'default',
                        top_tab_url: pendingTopTabUrl || null,
                        updated_at: new Date().toISOString()
                    }, { onConflict: 'username' });
            } catch (spErr) {
                console.warn('Supabase direct upsert error:', spErr);
            }
        }

        applyUserBackgrounds(newBgState);
        closeSettingsModal();

        if (typeof showToastNotification === 'function') {
            showToastNotification('✨ Đã lưu cài đặt giao diện thành công!');
        } else {
            alert('✨ Đã lưu cài đặt giao diện thành công!');
        }

    } catch (err) {
        console.error('Lỗi khi lưu cài đặt giao diện:', err);
        alert('Không thể lưu cài đặt giao diện. Vui lòng thử lại!');
    } finally {
        if (saveBtn) {
            saveBtn.disabled = false;
            saveBtn.innerHTML = originalBtnText;
        }
    }
}

function resetBackgroundsToDefault() {
    userBgState = { web_bg: '', chat_bg: '', lyric_bg: '', top_tab_type: 'default', top_tab_url: '' };
    applyUserBackgrounds(userBgState);
}

/* ==========================================================================
   GAME ĐOÁN TỪ THEO HÌNH (PICTURE QUIZ SYSTEM)
   ========================================================================== */

let currentQuizPacks = [];
let quizActiveSession = null;
let adminQuizPacksWorkingCopy = [];
let activeAdminPackId = null;

// Socket events for Quiz
socket.on('quizPacksUpdated', (packs) => {
    currentQuizPacks = packs || [];
    renderQuizPacksLobby();
    const adminCol = document.getElementById('quiz-admin-column');
    if (adminCol && !adminCol.classList.contains('hidden')) {
        openQuizAdminTab();
    }
});

socket.on('quizPacksResult', (packs) => {
    currentQuizPacks = packs || [];
    renderQuizPacksLobby();
});

function isQuizPackCompleteClient(pack) {
    if (!pack || !Array.isArray(pack.items)) return false;
    const validItems = pack.items.filter(item => item && item.name && item.name.trim() !== '' && item.imageUrl && item.imageUrl.trim() !== '');
    return validItems.length >= 4;
}

let currentQuizState = null;
let currentQuizSessionId = null;
let mySelectedOptionIndex = null;
let lastRenderedQuestionIndex = -1;
let myLastAnswerResult = null;
let userManuallyClosedQuiz = false;
let myQuizHostToken = localStorage.getItem('my_quiz_host_token') || null;

socket.on('quizRoomUpdate', (state) => {
    currentQuizState = state;
    renderMultiplayerQuizState(state);
});

socket.on('quizRoomTimerTick', ({ timeLeft, answeredCount, totalPlayersCount }) => {
    const timeSec = document.getElementById('quiz-time-sec');
    if (timeSec) timeSec.innerText = `${timeLeft}s`;

    const textBadge = document.getElementById('quiz-answered-count-text');
    if (textBadge) textBadge.innerText = `${answeredCount}/${totalPlayersCount} đã chọn`;

    if (currentQuizState) {
        currentQuizState.timeLeft = timeLeft;
        const fill = document.getElementById('quiz-progress-fill');
        if (fill && currentQuizState.timerSeconds) {
            const pct = Math.round((timeLeft / currentQuizState.timerSeconds) * 100);
            fill.style.width = `${pct}%`;
        }
    }
});

socket.on('quizAnswerProgress', ({ answeredCount, totalPlayersCount }) => {
    const textBadge = document.getElementById('quiz-answered-count-text');
    if (textBadge) textBadge.innerText = `${answeredCount}/${totalPlayersCount} đã chọn`;
});

function openPictureQuizGame() {
    userManuallyClosedQuiz = false;
    socket.emit('getQuizPacks', (packs) => {
        if (Array.isArray(packs)) currentQuizPacks = packs;
        renderQuizPacksLobby();
    });

    socket.emit('getQuizState', (state) => {
        currentQuizState = state;
        document.getElementById('picture-quiz-overlay').classList.remove('hidden');
        setTimeout(() => { if (window.LiquidGlass) window.LiquidGlass.refresh(); }, 50);
        renderMultiplayerQuizState(state);
    });
}

function closePictureQuizGame() {
    userManuallyClosedQuiz = true;
    document.getElementById('picture-quiz-overlay').classList.add('hidden');

    if (currentQuizState && currentQuizState.active) {
        socket.emit('endMultiplayerQuiz', { hostToken: myQuizHostToken }, (res) => {
            if (res && res.success) {
                myQuizHostToken = null;
                localStorage.removeItem('my_quiz_host_token');
            }
        });
    }
}

function returnToQuizLobby() {
    userManuallyClosedQuiz = false;
    currentQuizSessionId = null;
    lastRenderedQuestionIndex = -1;
    mySelectedOptionIndex = null;
    myLastAnswerResult = null;
    if (currentQuizState && currentQuizState.active) {
        socket.emit('endMultiplayerQuiz', { hostToken: myQuizHostToken }, (res) => {
            if (res && res.success) {
                myQuizHostToken = null;
                localStorage.removeItem('my_quiz_host_token');
            }
        });
    }
    document.getElementById('quiz-lobby-view').classList.remove('hidden');
    document.getElementById('quiz-game-view').classList.add('hidden');
    document.getElementById('quiz-result-view').classList.add('hidden');
    renderQuizPacksLobby();
}

function confirmEndQuizGame() {
    if (confirm("Bạn có chắc chắn muốn kết thúc trò chơi đoán hình ngay lập tức?")) {
        socket.emit('endMultiplayerQuiz', { hostToken: myQuizHostToken }, (res) => {
            if (res && res.success) {
                myQuizHostToken = null;
                localStorage.removeItem('my_quiz_host_token');
            } else if (res && !res.success) {
                alert(res.message || 'Không thể kết thúc trò chơi!');
            }
        });
    }
}

function renderQuizPacksLobby() {
    const grid = document.getElementById('quiz-packs-grid');
    if (!grid) return;
    grid.innerHTML = '';

    if (!currentQuizPacks || currentQuizPacks.length === 0) {
        grid.innerHTML = `<div style="grid-column: 1/-1; text-align: center; color: var(--text-muted); padding: 30px;">Chưa có bộ câu hỏi nào. ${myRole === 'admin' ? 'Vào sidebar chọn "Kho Đoán Hình" để tạo!' : ''}</div>`;
        return;
    }

    currentQuizPacks.forEach((pack) => {
        const validItems = (pack.items || []).filter(it => it && it.name && it.name.trim() && it.imageUrl && it.imageUrl.trim());
        const isComplete = validItems.length >= 4;

        const card = document.createElement('div');
        card.className = 'quiz-pack-card';

        let thumbsHtml = '';
        if (validItems.length > 0) {
            thumbsHtml = `<div class="quiz-pack-thumbs-strip">` +
                validItems.slice(0, 4).map(it => `<img src="${it.imageUrl}" class="quiz-pack-thumb-item" alt="${it.name}" onerror="this.src='/assets/images/background-chat.jpeg'">`).join('') +
                `</div>`;
        }

        const badgeHtml = isComplete
            ? `<span class="quiz-pack-badge ready">✅ ${validItems.length} câu (Sẵn sàng)</span>`
            : `<span class="quiz-pack-badge not-ready">⚠️ ${validItems.length}/4 câu (Chưa đủ)</span>`;

        const playBtnHtml = isComplete
            ? `<button class="caro-btn" style="width: 100%; background: linear-gradient(135deg, #87cefa, #ff4757); color: #fff; font-weight: 800; border: none; margin-top: 6px;" onclick="startQuizGame('${pack.id}')">🚀 Bắt Đầu Trận Đấu (Multiplayer)</button>`
            : `<button class="caro-btn" style="width: 100%; background: rgba(255,255,255,0.05); color: var(--text-muted); border: 1px solid rgba(255,255,255,0.1); cursor: not-allowed; margin-top: 6px;" disabled>⚠️ Cần tối thiểu 4 câu để chơi</button>`;

        card.innerHTML = `
            <div class="quiz-pack-card-header">
                <div class="quiz-pack-card-title">${pack.name}</div>
                ${badgeHtml}
            </div>
            <div class="quiz-pack-card-desc">${pack.description || 'Bộ câu hỏi trắc nghiệm 4 đáp án.'}</div>
            ${thumbsHtml}
            ${playBtnHtml}
        `;

        grid.appendChild(card);
    });
}

function startQuizGame(packId) {
    userManuallyClosedQuiz = false;
    socket.emit('startMultiplayerQuiz', { packId, starterName: myUsername || '' }, (res) => {
        if (res && res.success) {
            if (res.hostToken) {
                myQuizHostToken = res.hostToken;
                localStorage.setItem('my_quiz_host_token', res.hostToken);
            }
        } else {
            alert((res && res.message) || 'Không thể bắt đầu trận đấu!');
        }
    });
}

function submitKahootOption(optionIndex) {
    if (mySelectedOptionIndex !== null) return;
    mySelectedOptionIndex = optionIndex;
    myLastAnswerResult = null;

    const btns = document.querySelectorAll('#quiz-options-grid .quiz-kahoot-opt');
    btns.forEach((btn, idx) => {
        btn.disabled = true;
        if (idx === optionIndex) {
            btn.classList.add('selected');
        } else {
            btn.style.opacity = '0.4';
        }
    });

    const banner = document.getElementById('quiz-feedback-banner');
    if (banner) {
        banner.innerHTML = `⏳ ĐÃ CHỐT ĐÁP ÁN! ĐANG CHỜ CÁC NGƯỜI CHƠI KHÁC...`;
        banner.style.background = 'rgba(255, 212, 59, 0.2)';
        banner.style.color = '#ffd43b';
        banner.style.border = '1px solid rgba(255, 212, 59, 0.4)';
        banner.classList.remove('hidden');
    }

    socket.emit('submitQuizAnswer', { optionIndex }, (res) => {
        if (res && res.success) {
            myLastAnswerResult = res;
            const myScoreEl = document.getElementById('quiz-my-score-text');
            if (myScoreEl && typeof res.totalScore === 'number') {
                myScoreEl.innerText = `Điểm: ${res.totalScore}đ`;
            }
            if (banner && mySelectedOptionIndex !== null) {
                if (res.isCorrect) {
                    banner.innerHTML = `🎉 ĐÃ CHỐT ĐÁP ÁN! ĐÚNG RỒI (+${res.scoreAdded} điểm)`;
                    banner.style.background = 'rgba(81, 207, 102, 0.25)';
                    banner.style.color = '#51cf66';
                    banner.style.border = '1px solid rgba(81, 207, 102, 0.5)';
                } else {
                    banner.innerHTML = `❌ ĐÃ CHỐT ĐÁP ÁN! (CHƯA CHÍNH XÁC)`;
                    banner.style.background = 'rgba(255, 71, 87, 0.25)';
                    banner.style.color = '#ff4757';
                    banner.style.border = '1px solid rgba(255, 71, 87, 0.5)';
                }
            }
        }
    });
}

function renderMultiplayerQuizState(state) {
    if (!state || !state.active) {
        currentQuizSessionId = null;
        lastRenderedQuestionIndex = -1;
        mySelectedOptionIndex = null;
        myLastAnswerResult = null;
        userManuallyClosedQuiz = false;
        document.getElementById('quiz-lobby-view').classList.remove('hidden');
        document.getElementById('quiz-game-view').classList.add('hidden');
        document.getElementById('quiz-result-view').classList.add('hidden');
        renderQuizPacksLobby();
        return;
    }

    const loginSection = document.getElementById('login-section');
    if (loginSection && !loginSection.classList.contains('hidden')) {
        return;
    }

    const overlay = document.getElementById('picture-quiz-overlay');

    // Reset state when a brand new game session starts
    const isNewSession = (currentQuizSessionId !== state.gameSessionId);
    if (isNewSession) {
        currentQuizSessionId = state.gameSessionId;
        userManuallyClosedQuiz = false;
        lastRenderedQuestionIndex = -1;
        mySelectedOptionIndex = null;
        myLastAnswerResult = null;
    }

    if (userManuallyClosedQuiz) {
        overlay.classList.add('hidden');
    } else {
        if (overlay.classList.contains('hidden')) {
            overlay.classList.remove('hidden');
            setTimeout(() => { if (window.LiquidGlass) window.LiquidGlass.refresh(); }, 50);
        }
    }

    if (state.state === 'question' || state.state === 'reveal') {
        document.getElementById('quiz-lobby-view').classList.add('hidden');
        document.getElementById('quiz-result-view').classList.add('hidden');
        document.getElementById('quiz-game-view').classList.remove('hidden');

        // Reset option choice on new question index
        if (lastRenderedQuestionIndex !== state.currentIndex) {
            lastRenderedQuestionIndex = state.currentIndex;
            mySelectedOptionIndex = null;
            myLastAnswerResult = null;
        }

        const totalQ = state.totalQuestions || 1;
        const curQIndex = (state.currentIndex || 0) + 1;
        document.getElementById('quiz-question-counter').innerText = `CÂU ${curQIndex} / ${totalQ}`;

        // End Game button visibility check for Host / Admin
        const endGameBtn = document.getElementById('quiz-end-game-btn');
        if (endGameBtn) {
            const cleanHostName = (state.hostName || '').replace(' 😎', '').trim().toLowerCase();
            const cleanMyName = (myUsername || '').replace(' 😎', '').trim().toLowerCase();
            const isHost = (state.hostId && state.hostId === socket.id) ||
                           (cleanHostName && cleanMyName && cleanHostName === cleanMyName);
            const isAdmin = (myRole === 'admin');
            if (isHost || isAdmin) {
                endGameBtn.classList.remove('hidden');
            } else {
                endGameBtn.classList.add('hidden');
            }
        }

        // Personal Live Score & Rank update
        let myScore = 0;
        let myRankStr = '';
        if (Array.isArray(state.leaderboard)) {
            const cleanMyName = (myUsername || '').replace(' 😎', '').trim().toLowerCase();
            const myIdx = state.leaderboard.findIndex(p => 
                (p.id && p.id === socket.id) || 
                (p.name && (p.name === myUsername || p.name.replace(' 😎', '').trim().toLowerCase() === cleanMyName))
            );
            if (myIdx !== -1) {
                myScore = state.leaderboard[myIdx].score || 0;
                myRankStr = ` (#${myIdx + 1})`;
            }
        }
        const myScoreEl = document.getElementById('quiz-my-score-text');
        if (myScoreEl) {
            myScoreEl.innerText = `Điểm: ${myScore}đ${myRankStr}`;
        }

        const fill = document.getElementById('quiz-progress-fill');
        if (fill && state.timerSeconds) {
            const pct = Math.round((state.timeLeft / state.timerSeconds) * 100);
            fill.style.width = `${pct}%`;
        }

        document.getElementById('quiz-answered-count-text').innerText = `${state.answeredCount || 0}/${state.totalPlayersCount || 1} đã chọn`;
        document.getElementById('quiz-time-sec').innerText = `${state.timeLeft || 0}s`;

        const imgEl = document.getElementById('quiz-current-image');
        if (state.question && state.question.imageUrl) {
            imgEl.src = state.question.imageUrl;
        }

        const icons = ['▲', '◆', '●', '■'];
        const optionsGrid = document.getElementById('quiz-options-grid');
        optionsGrid.innerHTML = '';

        if (state.question && Array.isArray(state.question.options)) {
            state.question.options.forEach((optText, idx) => {
                const btn = document.createElement('button');
                btn.className = `quiz-kahoot-opt quiz-kahoot-opt-${idx}`;
                btn.onclick = () => submitKahootOption(idx);

                if (mySelectedOptionIndex !== null) {
                    btn.disabled = true;
                    if (mySelectedOptionIndex === idx) btn.classList.add('selected');
                    else btn.style.opacity = '0.4';
                }

                if (state.state === 'reveal') {
                    btn.disabled = true;
                    if (idx === state.question.correctOptionIndex) {
                        btn.classList.add('correct-answer');
                        btn.style.opacity = '1';
                    } else {
                        btn.classList.add('wrong-answer');
                    }
                }

                btn.innerHTML = `
                    <div class="quiz-kahoot-opt-icon">${icons[idx]}</div>
                    <span>${optText}</span>
                `;
                optionsGrid.appendChild(btn);
            });
        }

        // Render Histogram during Reveal Phase
        const histView = document.getElementById('quiz-histogram-view');
        if (state.state === 'reveal') {
            histView.classList.remove('hidden');
            const counts = state.optionCounts || [0, 0, 0, 0];
            const maxVotes = Math.max(1, ...counts);
            counts.forEach((c, idx) => {
                const bar = document.getElementById(`hist-bar-${idx}`);
                const cnt = document.getElementById(`hist-count-${idx}`);
                if (bar) bar.style.height = `${Math.round((c / maxVotes) * 100)}%`;
                if (cnt) cnt.innerText = c;
            });
        } else {
            histView.classList.add('hidden');
        }

        // Render Feedback Banner
        const feedbackBanner = document.getElementById('quiz-feedback-banner');
        if (state.state === 'reveal') {
            const correctText = state.question ? state.question.correctAnswer : '';
            if (myLastAnswerResult) {
                if (myLastAnswerResult.isCorrect) {
                    feedbackBanner.innerHTML = `🎉 CHÍNH XÁC! Bạn nhận được <span style="color:#ffd43b; font-weight:bold;">+${myLastAnswerResult.scoreAdded} điểm</span>! (Tổng: ${myLastAnswerResult.totalScore}đ)`;
                    feedbackBanner.style.background = 'rgba(81, 207, 102, 0.25)';
                    feedbackBanner.style.color = '#51cf66';
                    feedbackBanner.style.border = '1px solid rgba(81, 207, 102, 0.5)';
                } else {
                    feedbackBanner.innerHTML = `❌ TIẾC QUÁ! Đáp án đúng là: <span style="color:#51cf66; font-weight:bold;">${correctText}</span>`;
                    feedbackBanner.style.background = 'rgba(255, 71, 87, 0.25)';
                    feedbackBanner.style.color = '#ff4757';
                    feedbackBanner.style.border = '1px solid rgba(255, 71, 87, 0.5)';
                }
            } else if (mySelectedOptionIndex !== null && mySelectedOptionIndex === state.question.correctOptionIndex) {
                feedbackBanner.innerHTML = `🎉 CHÍNH XÁC! TỐC ĐỘ XUẤT SẮC!`;
                feedbackBanner.style.background = 'rgba(81, 207, 102, 0.25)';
                feedbackBanner.style.color = '#51cf66';
                feedbackBanner.style.border = '1px solid rgba(81, 207, 102, 0.5)';
            } else if (mySelectedOptionIndex !== null) {
                feedbackBanner.innerHTML = `❌ TIẾC QUÁ! Đáp án đúng là: <span style="color:#51cf66; font-weight:bold;">${correctText}</span>`;
                feedbackBanner.style.background = 'rgba(255, 71, 87, 0.25)';
                feedbackBanner.style.color = '#ff4757';
                feedbackBanner.style.border = '1px solid rgba(255, 71, 87, 0.5)';
            } else {
                feedbackBanner.innerHTML = `⏰ HẾT GIỜ HOẶC VÀO TRỄ! Đáp án đúng là: <span style="color:#51cf66; font-weight:bold;">${correctText}</span>`;
                feedbackBanner.style.background = 'rgba(255, 212, 59, 0.2)';
                feedbackBanner.style.color = '#ffd43b';
                feedbackBanner.style.border = '1px solid rgba(255, 212, 59, 0.4)';
            }
            feedbackBanner.classList.remove('hidden');
        } else if (mySelectedOptionIndex === null) {
            feedbackBanner.classList.add('hidden');
        }

        // Render Live Leaderboard Ticker at bottom
        const ticker = document.getElementById('quiz-leaderboard-ticker');
        if (ticker && Array.isArray(state.leaderboard)) {
            const top3 = state.leaderboard.slice(0, 4);
            ticker.innerHTML = top3.map((p, rank) => {
                const medals = ['👑', '🥈', '🥉', '4️⃣'];
                return `<span style="color: ${p.color || '#fff'};">${medals[rank]} ${p.name}: <span style="color:#ffd43b;">${p.score}đ</span></span>`;
            }).join(' &nbsp;|&nbsp; ');
        }
    } else if (state.state === 'finished') {
        document.getElementById('quiz-lobby-view').classList.add('hidden');
        document.getElementById('quiz-game-view').classList.add('hidden');
        document.getElementById('quiz-result-view').classList.remove('hidden');

        document.getElementById('quiz-result-pack-title').innerText = `Bộ câu hỏi: ${state.packName || ''}`;

        const leaderboard = state.leaderboard || [];

        // 3D Podium Render
        const podiumContainer = document.getElementById('quiz-podium-container');
        if (podiumContainer) {
            const p1 = leaderboard[0];
            const p2 = leaderboard[1];
            const p3 = leaderboard[2];

            podiumContainer.innerHTML = `
                <div class="podium-step">
                    ${p2 ? `
                        <div class="podium-avatar-box">
                            <div class="podium-crown">🥈</div>
                            <div class="podium-name" style="color: ${p2.color || '#fff'}">${p2.name}</div>
                            <div class="podium-score">${p2.score}đ</div>
                        </div>
                        <div class="podium-block podium-2nd">2</div>
                    ` : ''}
                </div>
                <div class="podium-step">
                    ${p1 ? `
                        <div class="podium-avatar-box">
                            <div class="podium-crown">👑</div>
                            <div class="podium-name" style="color: ${p1.color || '#fff'}">${p1.name}</div>
                            <div class="podium-score">${p1.score}đ</div>
                        </div>
                        <div class="podium-block podium-1st">1</div>
                    ` : ''}
                </div>
                <div class="podium-step">
                    ${p3 ? `
                        <div class="podium-avatar-box">
                            <div class="podium-crown">🥉</div>
                            <div class="podium-name" style="color: ${p3.color || '#fff'}">${p3.name}</div>
                            <div class="podium-score">${p3.score}đ</div>
                        </div>
                        <div class="podium-block podium-3rd">3</div>
                    ` : ''}
                </div>
            `;
        }

        // Full Scoreboard Table
        const listEl = document.getElementById('quiz-final-leaderboard-list');
        if (listEl) {
            listEl.innerHTML = leaderboard.map((p, index) => `
                <div style="display: flex; justify-content: space-between; align-items: center; padding: 8px 14px; background: rgba(255,255,255,0.05); border-radius: 8px; font-size: 14px;">
                    <div style="display: flex; align-items: center; gap: 10px;">
                        <span style="font-weight: 800; color: #ffd43b; width: 24px;">#${index + 1}</span>
                        <span style="font-weight: 700; color: ${p.color || '#fff'};">${p.name}</span>
                    </div>
                    <div style="display: flex; gap: 16px; font-weight: 700;">
                        <span style="color: #51cf66;">🎯 ${p.correctCount || 0} câu đúng</span>
                        <span style="color: #ffd43b;">🏆 ${p.score} điểm</span>
                    </div>
                </div>
            `).join('');
        }
    }
}

/* --- ADMIN KHO QUIZ MANAGEMENT SYSTEM --- */

function openQuizAdminTab() {
    if (myRole !== 'admin') return;

    socket.emit('getQuizPacks', (packs) => {
        if (Array.isArray(packs)) {
            currentQuizPacks = packs;
        }
        adminQuizPacksWorkingCopy = JSON.parse(JSON.stringify(currentQuizPacks || []));
        if (adminQuizPacksWorkingCopy.length > 0) {
            if (!activeAdminPackId || !adminQuizPacksWorkingCopy.find(p => p.id === activeAdminPackId)) {
                activeAdminPackId = adminQuizPacksWorkingCopy[0].id;
            }
        } else {
            activeAdminPackId = null;
        }

        renderAdminQuizPacksList();
        renderAdminPackEditor();
    });
}

function openQuizAdminModal() {
    showTab('quiz-admin');
}

function closeQuizAdminModal() {
    showTab('home');
}

function renderAdminQuizPacksList() {
    const listEl = document.getElementById('admin-quiz-pack-selector-list');
    if (!listEl) return;
    listEl.innerHTML = '';

    if (!adminQuizPacksWorkingCopy || adminQuizPacksWorkingCopy.length === 0) {
        listEl.innerHTML = `<div style="font-size: 13px; color: var(--text-muted); text-align: center; padding: 12px;">Chưa có bộ nào</div>`;
        return;
    }

    adminQuizPacksWorkingCopy.forEach(pack => {
        const validItems = (pack.items || []).filter(it => it && it.name && it.name.trim() && it.imageUrl && it.imageUrl.trim());
        const isComplete = validItems.length >= 4;
        const isActive = pack.id === activeAdminPackId;

        const itemBtn = document.createElement('button');
        itemBtn.type = 'button';
        itemBtn.className = `quiz-admin-pack-btn${isActive ? ' active' : ''}`;

        itemBtn.onclick = () => {
            activeAdminPackId = pack.id;
            renderAdminQuizPacksList();
            renderAdminPackEditor();
        };

        const statusDot = isComplete
            ? `<span style="color: #51cf66; font-size: 12px; font-weight: 800; background: rgba(81, 207, 102, 0.2); padding: 2px 8px; border-radius: 10px; border: 1px solid rgba(81, 207, 102, 0.4);">✅ ${validItems.length} câu</span>`
            : `<span style="color: #ff4757; font-size: 12px; font-weight: 800; background: rgba(255, 71, 87, 0.2); padding: 2px 8px; border-radius: 10px; border: 1px solid rgba(255, 71, 87, 0.4);">⚠️ ${validItems.length}/4</span>`;

        itemBtn.innerHTML = `
            <div style="font-size: 14px; font-weight: 700; text-overflow: ellipsis; overflow: hidden; white-space: nowrap; max-width: 140px;">${pack.name}</div>
            ${statusDot}
        `;

        listEl.appendChild(itemBtn);
    });
}

function createEmptyQuizPack() {
    const newPack = {
        id: 'pack-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6),
        name: 'Bộ câu hỏi mới ' + (adminQuizPacksWorkingCopy.length + 1),
        description: 'Mô tả bộ câu hỏi...',
        items: []
    };

    adminQuizPacksWorkingCopy.push(newPack);
    activeAdminPackId = newPack.id;

    renderAdminQuizPacksList();
    renderAdminPackEditor();
}

function deleteCurrentAdminPack() {
    if (!activeAdminPackId) return;
    if (!confirm('Bạn có chắc chắn muốn xóa bộ câu hỏi này khỏi kho?')) return;

    adminQuizPacksWorkingCopy = adminQuizPacksWorkingCopy.filter(p => p.id !== activeAdminPackId);
    if (adminQuizPacksWorkingCopy.length > 0) {
        activeAdminPackId = adminQuizPacksWorkingCopy[0].id;
    } else {
        activeAdminPackId = null;
    }

    renderAdminQuizPacksList();
    renderAdminPackEditor();
}

function renderAdminPackEditor() {
    const editorContent = document.getElementById('admin-pack-editor-content');
    const editorEmpty = document.getElementById('admin-pack-editor-empty');

    if (!activeAdminPackId) {
        editorContent.classList.add('hidden');
        editorEmpty.classList.remove('hidden');
        return;
    }

    const pack = adminQuizPacksWorkingCopy.find(p => p.id === activeAdminPackId);
    if (!pack) {
        editorContent.classList.add('hidden');
        editorEmpty.classList.remove('hidden');
        return;
    }

    editorContent.classList.remove('hidden');
    editorEmpty.classList.add('hidden');

    document.getElementById('admin-pack-name-input').value = pack.name || '';
    document.getElementById('admin-pack-desc-input').value = pack.description || '';

    updateAdminPackHeader();
}

function updateAdminPackHeader() {
    if (!activeAdminPackId) return;
    const pack = adminQuizPacksWorkingCopy.find(p => p.id === activeAdminPackId);
    if (!pack) return;

    const nameVal = document.getElementById('admin-pack-name-input').value;
    const descVal = document.getElementById('admin-pack-desc-input').value;

    pack.name = nameVal;
    pack.description = descVal;

    const validItems = (pack.items || []).filter(it => it && it.name && it.name.trim() && it.imageUrl && it.imageUrl.trim());
    const isComplete = validItems.length >= 4;

    const banner = document.getElementById('admin-pack-status-banner');
    if (isComplete) {
        banner.style.background = 'rgba(81, 207, 102, 0.2)';
        banner.style.color = '#51cf66';
        banner.style.border = '1px solid rgba(81, 207, 102, 0.4)';
        banner.innerHTML = `✅ BỘ CÂU HỎI ĐỦ ĐIỀU KIỆN! Có ${validItems.length} item hợp lệ (đầy đủ tên & ảnh). Có thể sử dụng làm game trắc nghiệm 4 đáp án.`;
    } else {
        banner.style.background = 'rgba(255, 71, 87, 0.2)';
        banner.style.color = '#ff4757';
        banner.style.border = '1px solid rgba(255, 71, 87, 0.4)';
        banner.innerHTML = `⚠️ CHƯA ĐỦ ĐIỀU KIỆN! Cần ít nhất 4 item có đầy đủ TÊN và ẢNH để có thể xếp thành bộ câu hỏi. (Hiện có: ${validItems.length}/4 item)`;
    }

    renderAdminQuizPacksList();
    renderAdminPackItemsContainer();
}

function renderAdminPackItemsContainer() {
    const container = document.getElementById('admin-pack-items-container');
    if (!container || !activeAdminPackId) return;
    const pack = adminQuizPacksWorkingCopy.find(p => p.id === activeAdminPackId);
    if (!pack) return;

    container.innerHTML = '';

    if (!pack.items || pack.items.length === 0) {
        container.innerHTML = `<div style="font-size: 14px; color: var(--text-muted); text-align: center; padding: 30px; font-weight: 600;">Bộ câu hỏi này chưa có câu hỏi nào. Bấm "+ Thêm Câu Hỏi" phía trên để thêm!</div>`;
        return;
    }

    pack.items.forEach((item) => {
        const itemCard = document.createElement('div');
        itemCard.className = 'quiz-item-card-input-box';
        itemCard.style.display = 'flex';
        itemCard.style.alignItems = 'center';
        itemCard.style.gap = '12px';

        const thumbSrc = item.imageUrl || '/assets/images/background-chat.jpeg';

        itemCard.innerHTML = `
            <img src="${thumbSrc}" id="thumb-preview-${item.id}" alt="Item image" style="width: 54px; height: 54px; object-fit: cover; border-radius: 12px; border: 1.5px solid rgba(176, 224, 250,0.3); background: #000;" onerror="this.src='/assets/images/background-chat.jpeg'">
            <div style="flex: 1; display: flex; flex-direction: column; gap: 8px;">
                <input type="text" class="login-input" style="padding: 8px 12px; font-size: 13px; font-weight: 700; background: rgba(0,0,0,0.3); border: 1px solid rgba(176, 224, 250,0.2); border-radius: 10px; color: #fff;" placeholder="Tên đáp án đúng (Ví dụ: Cờ Việt Nam)..." value="${item.name || ''}" oninput="updateAdminItemName('${item.id}', this.value)">
                
                <div style="display: flex; gap: 8px; align-items: center;">
                    <input type="text" class="login-input" style="padding: 6px 10px; font-size: 12px; flex: 1; background: rgba(0,0,0,0.3); border: 1px solid rgba(176, 224, 250,0.15); border-radius: 8px; color: var(--text-muted);" placeholder="Link URL ảnh (https://...)..." value="${item.imageUrl || ''}" oninput="updateAdminItemImageUrl('${item.id}', this.value)">
                    <label class="action-btn" style="padding: 6px 12px; font-size: 12px; cursor: pointer; white-space: nowrap; background: rgba(135, 206, 250,0.2); border: 1px solid rgba(135, 206, 250,0.4); color: #87cefa; font-weight: 700; border-radius: 8px;">
                        📷 Tải ảnh
                        <input type="file" accept="image/*" style="display: none;" onchange="handleAdminItemFileUpload(event, '${item.id}')">
                    </label>
                </div>
            </div>
            <button type="button" style="background: rgba(255,71,87,0.2); color: #ff4757; border: 1px solid rgba(255,71,87,0.4); border-radius: 10px; width: 36px; height: 36px; cursor: pointer; display: flex; align-items: center; justify-content: center; flex-shrink: 0; transition: all 0.2s ease;" onclick="deleteAdminPackItem('${item.id}')" title="Xóa item này">
                <span class="material-symbols-outlined" style="font-size: 20px;">delete</span>
            </button>
        `;

        container.appendChild(itemCard);
    });
}

function addAdminPackItem() {
    if (!activeAdminPackId) return;
    const pack = adminQuizPacksWorkingCopy.find(p => p.id === activeAdminPackId);
    if (!pack) return;

    if (!pack.items) pack.items = [];
    const newItem = {
        id: 'item-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6),
        name: '',
        imageUrl: ''
    };

    pack.items.push(newItem);
    updateAdminPackHeader();
}

function deleteAdminPackItem(itemId) {
    if (!activeAdminPackId) return;
    const pack = adminQuizPacksWorkingCopy.find(p => p.id === activeAdminPackId);
    if (!pack || !pack.items) return;

    pack.items = pack.items.filter(it => it.id !== itemId);
    updateAdminPackHeader();
}

function updateAdminItemName(itemId, val) {
    if (!activeAdminPackId) return;
    const pack = adminQuizPacksWorkingCopy.find(p => p.id === activeAdminPackId);
    if (!pack || !pack.items) return;

    const item = pack.items.find(it => it.id === itemId);
    if (item) {
        item.name = val;
        const validItems = pack.items.filter(it => it && it.name && it.name.trim() && it.imageUrl && it.imageUrl.trim());
        const isComplete = validItems.length >= 4;

        const banner = document.getElementById('admin-pack-status-banner');
        if (banner) {
            if (isComplete) {
                banner.style.background = 'rgba(81, 207, 102, 0.2)';
                banner.style.color = '#51cf66';
                banner.style.border = '1px solid rgba(81, 207, 102, 0.4)';
                banner.innerHTML = `✅ BỘ CÂU HỎI ĐỦ ĐIỀU KIỆN! Có ${validItems.length} item hợp lệ (đầy đủ tên & ảnh).`;
            } else {
                banner.style.background = 'rgba(255, 71, 87, 0.2)';
                banner.style.color = '#ff4757';
                banner.style.border = '1px solid rgba(255, 71, 87, 0.4)';
                banner.innerHTML = `⚠️ CHƯA ĐỦ ĐIỀU KIỆN! Cần ít nhất 4 item có đầy đủ TÊN và ẢNH để có thể xếp thành bộ câu hỏi. (Hiện có: ${validItems.length}/4 item)`;
            }
        }
        renderAdminQuizPacksList();
    }
}

function updateAdminItemImageUrl(itemId, val) {
    if (!activeAdminPackId) return;
    const pack = adminQuizPacksWorkingCopy.find(p => p.id === activeAdminPackId);
    if (!pack || !pack.items) return;

    const item = pack.items.find(it => it.id === itemId);
    if (item) {
        item.imageUrl = val.trim();
        const thumb = document.getElementById(`thumb-preview-${itemId}`);
        if (thumb) thumb.src = item.imageUrl || '/assets/images/background-chat.jpeg';

        const validItems = pack.items.filter(it => it && it.name && it.name.trim() && it.imageUrl && it.imageUrl.trim());
        const isComplete = validItems.length >= 4;

        const banner = document.getElementById('admin-pack-status-banner');
        if (banner) {
            if (isComplete) {
                banner.style.background = 'rgba(81, 207, 102, 0.2)';
                banner.style.color = '#51cf66';
                banner.style.border = '1px solid rgba(81, 207, 102, 0.4)';
                banner.innerHTML = `✅ BỘ CÂU HỎI ĐỦ ĐIỀU KIỆN! Có ${validItems.length} item hợp lệ (đầy đủ tên & ảnh).`;
            } else {
                banner.style.background = 'rgba(255, 71, 87, 0.2)';
                banner.style.color = '#ff4757';
                banner.style.border = '1px solid rgba(255, 71, 87, 0.4)';
                banner.innerHTML = `⚠️ CHƯA ĐỦ ĐIỀU KIỆN! Cần ít nhất 4 item có đầy đủ TÊN và ẢNH để có thể xếp thành bộ câu hỏi. (Hiện có: ${validItems.length}/4 item)`;
            }
        }
        renderAdminQuizPacksList();
    }
}

function handleAdminItemFileUpload(event, itemId) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
        updateAdminItemImageUrl(itemId, e.target.result);
    };
    reader.readAsDataURL(file);
}

function saveQuizAdminPacks() {
    if (myRole !== 'admin') {
        return alert('Chỉ Admin mới có quyền thực hiện thao tác này!');
    }

    socket.emit('adminSaveQuizPacks', adminQuizPacksWorkingCopy, (response) => {
        if (response && response.success) {
            currentQuizPacks = response.packs;
            closeQuizAdminModal();
            renderQuizPacksLobby();
            if (typeof showToastNotification === 'function') {
                showToastNotification('🎉 Đã lưu thành công kho bộ câu hỏi!');
            } else {
                alert('🎉 Đã lưu thành công kho bộ câu hỏi!');
            }
        } else {
            alert((response && response.message) || 'Lỗi khi lưu kho bộ câu hỏi!');
        }
    });
}

// ========================================================
// --- MESSENGER & FRIEND SYSTEM (1-ON-1 CHAT) ---
// ========================================================

let messengerActiveFriend = null;
let messengerConversations = [];
let messengerFriends = [];
let messengerPendingRequests = [];
let messengerSentRequests = [];
let messengerOnlineUserIds = new Set();
let messengerOnlineUsers = [];
let messengerOnlineUsersCache = new Map();
let messengerCurrentSubTab = 'chats';
let messengerFilterQuery = '';
let messengerTypingTimeout = null;
let messengerIsTyping = false;
let messengerTotalUnread = 0;
let messengerSearchDebounce = null;
let messengerHistoryCache = new Map();

function initMessenger() {
    const uid = currentUserId || localStorage.getItem('musiclive_user_id');
    if (!uid) return;
    if (typeof socket !== 'undefined' && socket.connected) {
        socket.emit('messenger:init', { userId: uid });
    }
}

function openMessengerTab() {
    const uid = currentUserId || localStorage.getItem('musiclive_user_id');
    if (!uid) {
        const listEl = document.getElementById('messenger-list-container');
        if (listEl) {
            listEl.innerHTML = `
                <div style="text-align: center; color: var(--text-muted); padding: 40px 16px; font-size: 13.5px;">
                    <span class="material-symbols-outlined" style="font-size: 46px; color: var(--accent); display: block; margin-bottom: 10px;">lock</span>
                    <div style="color: #fff; font-size: 15px; font-weight: 700; margin-bottom: 6px;">Cần đăng nhập tài khoản</div>
                    <p style="font-size: 13px; color: var(--text-muted); margin-bottom: 16px; line-height: 1.4;">Vui lòng đăng nhập để kết bạn và trò chuyện 1-1.</p>
                    <button type="button" class="messenger-primary-pill-btn" onclick="openLoginOverlayModal()">Đăng nhập ngay</button>
                </div>
            `;
        }
        return;
    }
    initMessenger();
}

function handleMessengerInitResult(data) {
    if (!data) return;
    messengerFriends = data.friends || [];
    messengerPendingRequests = data.pendingRequests || [];
    messengerSentRequests = data.sentRequests || [];
    messengerConversations = data.conversations || [];
    messengerOnlineUserIds = new Set((data.onlineUserIds || []).map(String));
    messengerOnlineUsers = data.onlineUsers || [];
    messengerOnlineUsersCache.clear();
    messengerOnlineUsers.forEach(u => messengerOnlineUsersCache.set(String(u.id), u));

    messengerFriends.forEach(f => {
        f.online = messengerOnlineUserIds.has(String(f.id));
    });
    messengerConversations.forEach(c => {
        if (c.friend) c.friend.online = messengerOnlineUserIds.has(String(c.friend.id));
    });

    updateMessengerBadges();
    renderMessengerList();

    if (messengerActiveFriend) {
        const updatedFriend = messengerFriends.find(f => String(f.id) === String(messengerActiveFriend.id)) ||
            (messengerConversations.find(c => c.friend && String(c.friend.id) === String(messengerActiveFriend.id))?.friend);
        if (updatedFriend) {
            messengerActiveFriend = updatedFriend;
            updateMessengerChatHeader();
        }
    }
}

function updateMessengerBadges() {
    messengerTotalUnread = messengerConversations.reduce((sum, c) => sum + (c.unreadCount || 0), 0);
    const navBadge = document.getElementById('navbar-messenger-badge');
    const sideBadge = document.getElementById('sidebar-messenger-badge');
    const reqBadge = document.getElementById('messenger-requests-badge');
    const chatsBadge = document.getElementById('messenger-chats-badge');
    const onlineBadge = document.getElementById('messenger-online-badge');

    if (navBadge) {
        if (messengerTotalUnread > 0) {
            navBadge.classList.remove('hidden');
            navBadge.textContent = messengerTotalUnread > 99 ? '99+' : messengerTotalUnread;
        } else {
            navBadge.classList.add('hidden');
        }
    }

    if (sideBadge) {
        if (messengerTotalUnread > 0) {
            sideBadge.classList.remove('hidden');
            sideBadge.textContent = messengerTotalUnread > 99 ? '99+' : messengerTotalUnread;
        } else {
            sideBadge.classList.add('hidden');
        }
    }

    if (reqBadge) {
        const count = messengerPendingRequests.length;
        if (count > 0) {
            reqBadge.classList.remove('hidden');
            reqBadge.textContent = count;
        } else {
            reqBadge.classList.add('hidden');
        }
    }

    if (chatsBadge) {
        if (messengerTotalUnread > 0) {
            chatsBadge.classList.remove('hidden');
            chatsBadge.textContent = messengerTotalUnread > 99 ? '99+' : messengerTotalUnread;
        } else {
            chatsBadge.classList.add('hidden');
        }
    }

    if (onlineBadge) {
        const oCount = messengerOnlineUsers.length;
        if (oCount > 0) {
            onlineBadge.classList.remove('hidden');
            onlineBadge.textContent = oCount > 99 ? '99+' : oCount;
        } else {
            onlineBadge.classList.add('hidden');
        }
    }
}

function refreshMessengerOnlineUsers() {
    const uid = currentUserId || localStorage.getItem('musiclive_user_id');
    if (typeof socket === 'undefined' || !socket.connected) return;
    socket.emit('messenger:getOnlineUsers', { userId: uid }, (res) => {
        if (res && Array.isArray(res.onlineUsers)) {
            messengerOnlineUsers = res.onlineUsers;
            messengerOnlineUsersCache.clear();
            messengerOnlineUsers.forEach(u => messengerOnlineUsersCache.set(String(u.id), u));
            updateMessengerBadges();
            if (messengerCurrentSubTab === 'online') {
                renderMessengerList();
            }
        }
    });
}

function switchMessengerTab(subtab) {
    messengerCurrentSubTab = subtab;
    document.querySelectorAll('.messenger-tab-btn').forEach(btn => {
        if (btn.getAttribute('data-subtab') === subtab) btn.classList.add('active');
        else btn.classList.remove('active');
    });
    if (subtab === 'online') {
        refreshMessengerOnlineUsers();
    }
    renderMessengerList();
}

function handleMessengerFilter(val) {
    messengerFilterQuery = (val || '').trim().toLowerCase();
    renderMessengerList();
}

function formatMessengerTime(isoString) {
    if (!isoString) return '';
    try {
        const d = new Date(isoString);
        const now = new Date();
        const diffMs = now - d;
        const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

        if (diffDays === 0) {
            return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
        } else if (diffDays === 1) {
            return 'Hôm qua';
        } else if (diffDays < 7) {
            const days = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
            return days[d.getDay()];
        } else {
            return d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' });
        }
    } catch (e) {
        return '';
    }
}

function formatMessengerDateDivider(isoString) {
    if (!isoString) return '';
    try {
        const d = new Date(isoString);
        const now = new Date();
        const diffMs = now - d;
        const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

        if (diffDays === 0) return 'Hôm nay';
        if (diffDays === 1) return 'Hôm qua';
        return d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
    } catch (e) {
        return '';
    }
}

function renderMessengerList() {
    const listEl = document.getElementById('messenger-list-container');
    if (!listEl) return;

    const defaultAvatarSvg = "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='48' height='48' viewBox='0 0 48 48'><rect width='48' height='48' rx='24' fill='%231c2632'/><text x='50%' y='55%' dominant-baseline='middle' text-anchor='middle' fill='%2387cefa' font-size='18' font-weight='bold'>👤</text></svg>";

    if (messengerCurrentSubTab === 'chats') {
        // Merge conversations and friends into a single unified list
        const friendIdsSet = new Set(messengerFriends.map(f => String(f.id)));
        const mergedMap = new Map();

        messengerConversations.forEach(c => {
            if (c.friend) mergedMap.set(String(c.friend.id), c);
        });
        messengerFriends.forEach(f => {
            if (!mergedMap.has(String(f.id))) {
                mergedMap.set(String(f.id), {
                    friend: f,
                    lastMessage: null,
                    unreadCount: 0,
                    updatedAt: null
                });
            }
        });

        let list = Array.from(mergedMap.values());
        if (messengerFilterQuery) {
            list = list.filter(c => {
                const f = c.friend;
                if (!f) return false;
                const name = (f.displayName || f.username || '').toLowerCase();
                return name.includes(messengerFilterQuery);
            });
        }

        if (list.length === 0) {
            listEl.innerHTML = `
                <div style="text-align: center; color: var(--text-muted); padding: 40px 16px; font-size: 13.5px;">
                    <span class="material-symbols-outlined" style="font-size: 38px; color: rgba(255,255,255,0.2); display: block; margin-bottom: 8px;">forum</span>
                    ${messengerFilterQuery ? 'Không tìm thấy đoạn chat hoặc bạn bè phù hợp' : 'Chưa có đoạn chat hay bạn bè nào.<br>Hãy bấm "+ Thêm bạn" hoặc xem mục <b>Online</b> để kết nối!'}
                </div>
            `;
            return;
        }

        listEl.innerHTML = list.map(c => {
            const f = c.friend;
            if (!f) return '';
            const isActive = messengerActiveFriend && String(messengerActiveFriend.id) === String(f.id);
            const isOnline = messengerOnlineUserIds.has(String(f.id));
            const isFriend = friendIdsSet.has(String(f.id));
            const avatarSrc = f.avatarUrl || defaultAvatarSvg;
            const timeStr = formatMessengerTime(c.updatedAt);
            const isUnread = (c.unreadCount || 0) > 0;

            let snippetText = isOnline ? '● Đang hoạt động' : 'Đã kết nối bạn bè';
            let snippetStyle = isOnline && !c.lastMessage ? 'color: #2ed573; font-weight: 600;' : '';
            if (c.lastMessage) {
                const myUid = currentUserId || localStorage.getItem('musiclive_user_id');
                const isMe = String(c.lastMessage.senderId) === String(myUid);
                const prefix = isMe ? 'Bạn: ' : '';
                if (c.lastMessage.mediaType === 'image') {
                    snippetText = prefix + '📷 [Hình ảnh]';
                } else if (c.lastMessage.mediaType === 'voice') {
                    snippetText = prefix + '🎤 [Tin nhắn thoại]';
                } else {
                    snippetText = prefix + (c.lastMessage.text || 'Đã gửi một tệp');
                }
            }

            const isAdm = isUserAdmin(f);
            const badgeHtml = isAdm ? getTikTokVerifiedBadgeHtml() : '';
            const cleanName = escapeHtml((f.displayName || f.username || '').replace(' 😎', '').trim());

            return `
                <div class="messenger-convo-item ${isActive ? 'active' : ''} ${isUnread ? 'unread' : ''}" onclick="selectMessengerConversation('${f.id}')">
                    <div class="messenger-avatar-wrap">
                        <img src="${avatarSrc}" alt="avatar" class="messenger-avatar-img" referrerpolicy="no-referrer" onerror="this.onerror=null; this.src='${defaultAvatarSvg}';">
                        <span class="messenger-online-dot ${isOnline ? 'online' : ''}"></span>
                    </div>
                    <div class="messenger-convo-info">
                        <div class="messenger-convo-name-row">
                            <div class="messenger-convo-name" style="color: ${f.nameColor || '#ffffff'};">${cleanName}${badgeHtml}</div>
                            <div class="messenger-convo-time">${timeStr}</div>
                        </div>
                        <div class="messenger-convo-msg-row">
                            <div class="messenger-convo-snippet" style="${snippetStyle}">${escapeHtml(snippetText)}</div>
                            ${isUnread ? '<span class="messenger-unread-dot"></span>' : ''}
                        </div>
                    </div>
                    ${isFriend ? `
                        <button type="button" class="messenger-action-icon-btn" onclick="event.stopPropagation(); confirmUnfriend('${f.id}', '${escapeHtml(f.displayName || f.username)}')" title="Hủy kết bạn" style="width: 28px; height: 28px; flex-shrink: 0; opacity: 0.7;">
                            <span class="material-symbols-outlined" style="font-size: 16px; color: #ff6b6b;">person_remove</span>
                        </button>
                    ` : ''}
                </div>
            `;
        }).join('');

    } else if (messengerCurrentSubTab === 'online') {
        let list = messengerOnlineUsers || [];
        if (messengerFilterQuery) {
            list = list.filter(u => {
                const name = (u.displayName || u.username || '').toLowerCase();
                return name.includes(messengerFilterQuery);
            });
        }

        if (list.length === 0) {
            listEl.innerHTML = `
                <div style="text-align: center; color: var(--text-muted); padding: 40px 16px; font-size: 13.5px;">
                    <span class="material-symbols-outlined" style="font-size: 38px; color: rgba(46,213,115,0.35); display: block; margin-bottom: 8px;">wifi_tethering</span>
                    ${messengerFilterQuery ? 'Không tìm thấy người dùng online phù hợp' : 'Hiện chưa có người dùng nào khác đang online trên web.'}
                </div>
            `;
            return;
        }

        const headerHtml = `
            <div style="padding: 6px 12px 4px; font-size: 11.5px; font-weight: 700; color: #2ed573; text-transform: uppercase; letter-spacing: 0.4px; display: flex; align-items: center; justify-content: space-between;">
                <span>● Đang trực tuyến trên web (${list.length})</span>
                <button type="button" onclick="refreshMessengerOnlineUsers()" style="background: transparent; border: none; color: var(--text-muted); cursor: pointer; display: inline-flex; align-items: center; gap: 3px; font-size: 11px;" title="Làm mới danh sách">
                    <span class="material-symbols-outlined" style="font-size: 14px;">refresh</span> Làm mới
                </button>
            </div>
        `;

        listEl.innerHTML = headerHtml + list.map(u => {
            const avatarSrc = u.avatarUrl || defaultAvatarSvg;
            const isAdm = isUserAdmin(u);
            const badgeHtml = isAdm ? getTikTokVerifiedBadgeHtml() : '';
            const cleanName = escapeHtml((u.displayName || u.username || 'Người dùng').replace(' 😎', '').trim());
            const isGuest = !!u.isGuest;
            const isFriend = u.relationship === 'friends';

            let actionHtml = '';
            if (isGuest) {
                actionHtml = `<span style="font-size: 11px; color: var(--text-muted); padding: 3px 8px; border-radius: 999px; background: rgba(255,255,255,0.06);">Khách</span>`;
            } else if (isFriend) {
                actionHtml = `
                    <button type="button" class="messenger-action-icon-btn" onclick="event.stopPropagation(); openDirectChatFromOnline('${u.id}')" title="Nhắn tin" style="color: #2ed573; border-color: rgba(46,213,115,0.4);">
                        <span class="material-symbols-outlined" style="font-size: 18px;">chat</span>
                    </button>
                `;
            } else if (u.relationship === 'pending_sent') {
                actionHtml = `
                    <button type="button" class="messenger-action-icon-btn" onclick="event.stopPropagation(); openDirectChatFromOnline('${u.id}')" title="Nhắn tin">
                        <span class="material-symbols-outlined" style="font-size: 17px; color: #0084ff;">chat</span>
                    </button>
                    <span style="font-size: 11px; color: var(--text-muted); padding: 4px 8px; border-radius: 999px; background: rgba(255,255,255,0.06);">Đã gửi</span>
                `;
            } else if (u.relationship === 'pending_received') {
                actionHtml = `
                    <button type="button" class="messenger-req-btn-accept" onclick="event.stopPropagation(); respondFriendRequest('${u.friendshipId}', 'accept')" style="padding: 5px 9px; font-size: 11.5px;">
                        <span class="material-symbols-outlined" style="font-size: 14px;">check</span> Chấp nhận
                    </button>
                `;
            } else {
                actionHtml = `
                    <button type="button" class="messenger-action-icon-btn" onclick="event.stopPropagation(); openDirectChatFromOnline('${u.id}')" title="Nhắn tin">
                        <span class="material-symbols-outlined" style="font-size: 17px; color: #0084ff;">chat</span>
                    </button>
                    <button type="button" class="messenger-action-icon-btn" onclick="event.stopPropagation(); sendFriendRequest('${u.id}', this)" title="Kết bạn" style="color: #38bdf8; border-color: rgba(56,189,248,0.4);">
                        <span class="material-symbols-outlined" style="font-size: 17px;">person_add</span>
                    </button>
                `;
            }

            const rowClick = isGuest ? '' : `onclick="openDirectChatFromOnline('${u.id}')"`;

            return `
                <div class="messenger-friend-item" ${rowClick} style="${isGuest ? 'cursor: default;' : ''}">
                    <div class="messenger-avatar-wrap">
                        <img src="${avatarSrc}" alt="avatar" class="messenger-avatar-img" referrerpolicy="no-referrer" onerror="this.onerror=null; this.src='${defaultAvatarSvg}';">
                        <span class="messenger-online-dot online"></span>
                    </div>
                    <div class="messenger-convo-info">
                        <div class="messenger-convo-name" style="color: ${u.nameColor || '#ffffff'};">${cleanName}${badgeHtml}</div>
                        <div class="messenger-convo-snippet" style="color: #2ed573; font-weight: 600;">
                            ${isGuest ? '● Đang xem web (Khách)' : `● Đang online${isFriend ? ' • Bạn bè' : ''}`}
                        </div>
                    </div>
                    <div class="messenger-req-actions">${actionHtml}</div>
                </div>
            `;
        }).join('');

    } else if (messengerCurrentSubTab === 'requests') {
        const list = messengerPendingRequests;
        if (list.length === 0) {
            listEl.innerHTML = `
                <div style="text-align: center; color: var(--text-muted); padding: 40px 16px; font-size: 13.5px;">
                    <span class="material-symbols-outlined" style="font-size: 38px; color: rgba(255,255,255,0.2); display: block; margin-bottom: 8px;">person_add</span>
                    Không có lời mời kết bạn nào.
                </div>
            `;
            return;
        }

        listEl.innerHTML = list.map(req => {
            const sender = req.sender || {};
            const avatarSrc = sender.avatarUrl || defaultAvatarSvg;
            const timeStr = formatMessengerTime(req.createdAt);
            const isAdm = isUserAdmin(sender);
            const badgeHtml = isAdm ? getTikTokVerifiedBadgeHtml() : '';
            const cleanName = escapeHtml((sender.displayName || sender.username || 'Người dùng').replace(' 😎', '').trim());

            return `
                <div class="messenger-request-item">
                    <div class="messenger-avatar-wrap">
                        <img src="${avatarSrc}" alt="avatar" class="messenger-avatar-img" referrerpolicy="no-referrer" onerror="this.onerror=null; this.src='${defaultAvatarSvg}';">
                    </div>
                    <div class="messenger-convo-info">
                        <div class="messenger-convo-name">${cleanName}${badgeHtml}</div>
                        <div class="messenger-convo-snippet">Đã gửi lời mời • ${timeStr}</div>
                    </div>
                    <div class="messenger-req-actions">
                        <button type="button" class="messenger-req-btn-accept" onclick="respondFriendRequest('${req.friendshipId}', 'accept')">
                            <span class="material-symbols-outlined" style="font-size: 15px;">check</span> Chấp nhận
                        </button>
                        <button type="button" class="messenger-req-btn-decline" onclick="respondFriendRequest('${req.friendshipId}', 'decline')">
                            Từ chối
                        </button>
                    </div>
                </div>
            `;
        }).join('');
    }
}

function selectMessengerConversation(friendId, fallbackUser = null) {
    let friend = (typeof friendId === 'object' && friendId !== null) ? friendId : null;
    const fIdStr = friend ? String(friend.id) : String(friendId);

    if (!friend) {
        friend = messengerFriends.find(f => String(f.id) === fIdStr);
    }
    if (!friend) {
        const convo = messengerConversations.find(c => c.friend && String(c.friend.id) === fIdStr);
        if (convo) friend = convo.friend;
    }
    if (!friend && fallbackUser) {
        friend = fallbackUser;
    }
    if (!friend && typeof messengerSearchUserCache !== 'undefined' && messengerSearchUserCache.has(fIdStr)) {
        friend = messengerSearchUserCache.get(fIdStr);
    }

    if (!friend) return;

    // Ensure friend is present in messengerFriends so UI list has it
    if (!messengerFriends.some(f => String(f.id) === String(friend.id))) {
        messengerFriends.unshift(friend);
    }
    // Ensure an entry in messengerConversations so chat list shows this conversation
    if (!messengerConversations.some(c => c.friend && String(c.friend.id) === String(friend.id))) {
        messengerConversations.unshift({
            friend: friend,
            unreadCount: 0,
            updatedAt: new Date().toISOString(),
            lastMessage: null
        });
    }

    messengerActiveFriend = friend;

    const container = document.querySelector('.messenger-container');
    if (container) container.classList.add('chat-active');

    const emptyState = document.getElementById('messenger-empty-state');
    const chatBox = document.getElementById('messenger-chat-box');
    if (emptyState) emptyState.classList.add('hidden');
    if (chatBox) chatBox.classList.remove('hidden');

    updateMessengerChatHeader();

    const convo = messengerConversations.find(c => c.friend && String(c.friend.id) === String(friendId));
    if (convo) {
        convo.unreadCount = 0;
        updateMessengerBadges();
    }
    renderMessengerList();

    const uid = currentUserId || localStorage.getItem('musiclive_user_id');
    if (uid && socket) {
        socket.emit('messenger:markRead', { userId: uid, friendId: friend.id });
    }

    loadMessengerChatHistory(friend.id);

    setTimeout(() => {
        const inp = document.getElementById('messenger-text-input');
        if (inp) inp.focus();
    }, 100);
}

function updateMessengerChatHeader() {
    if (!messengerActiveFriend) return;
    const defaultAvatarSvg = "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='48' height='48' viewBox='0 0 48 48'><rect width='48' height='48' rx='24' fill='%231c2632'/><text x='50%' y='55%' dominant-baseline='middle' text-anchor='middle' fill='%2387cefa' font-size='18' font-weight='bold'>👤</text></svg>";
    const isOnline = messengerOnlineUserIds.has(String(messengerActiveFriend.id));

    const avatarEl = document.getElementById('messenger-header-avatar');
    const dotEl = document.getElementById('messenger-header-online-dot');
    const nameEl = document.getElementById('messenger-header-name');
    const statusEl = document.getElementById('messenger-header-status');

    if (avatarEl) {
        avatarEl.setAttribute('referrerpolicy', 'no-referrer');
        const fAvatar = (messengerActiveFriend.avatarUrl || '').trim();
        avatarEl.dataset.triedProxy = '';
        avatarEl.onerror = function() {
            if (!this.dataset.triedProxy && fAvatar && !fAvatar.startsWith('/') && !fAvatar.startsWith('data:')) {
                this.dataset.triedProxy = '1';
                this.src = `/api/avatar-proxy?url=${encodeURIComponent(fAvatar)}`;
            } else {
                this.onerror = null;
                this.src = defaultAvatarSvg;
            }
        };
        avatarEl.src = fAvatar || defaultAvatarSvg;
    }
    if (dotEl) {
        if (isOnline) dotEl.classList.add('online');
        else dotEl.classList.remove('online');
    }
    if (nameEl) {
        const isAdm = isUserAdmin(messengerActiveFriend);
        const badge = isAdm ? getTikTokVerifiedBadgeHtml('badge-header') : '';
        const rawName = messengerActiveFriend.displayName || messengerActiveFriend.username || 'Người dùng';
        const cleanName = escapeHtml(rawName.replace(' 😎', '').trim());
        nameEl.innerHTML = `${cleanName}${badge}`;
        nameEl.style.color = messengerActiveFriend.nameColor || '#ffffff';
    }
    if (statusEl) {
        if (isOnline) {
            statusEl.textContent = '● Đang hoạt động';
            statusEl.classList.add('online');
        } else {
            statusEl.textContent = 'Ngoại tuyến';
            statusEl.classList.remove('online');
        }
    }
}

function closeMessengerMobileChat() {
    const container = document.querySelector('.messenger-container');
    if (container) container.classList.remove('chat-active');
}

function loadMessengerChatHistory(friendId) {
    const messagesArea = document.getElementById('messenger-messages-area');
    if (!messagesArea) return;

    const fIdStr = String(friendId);
    if (messengerHistoryCache.has(fIdStr) && messengerHistoryCache.get(fIdStr).length > 0) {
        renderMessengerMessages(messengerHistoryCache.get(fIdStr));
    } else {
        messagesArea.innerHTML = '<div style="text-align: center; color: var(--text-muted); padding: 30px; font-size: 13px;">Đang tải tin nhắn...</div>';
    }

    const uid = currentUserId || localStorage.getItem('musiclive_user_id');
    if (!uid || !socket) return;

    socket.emit('messenger:getHistory', { userId: uid, friendId }, (res) => {
        if (res && Array.isArray(res.messages)) {
            const existing = messengerHistoryCache.get(fIdStr) || [];
            const map = new Map();
            for (const m of existing) {
                if (m && m.id) map.set(String(m.id), m);
            }
            for (const m of res.messages) {
                if (m && m.id) map.set(String(m.id), m);
            }
            const merged = Array.from(map.values());
            merged.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));

            messengerHistoryCache.set(fIdStr, merged);
            if (messengerActiveFriend && String(messengerActiveFriend.id) === fIdStr) {
                renderMessengerMessages(merged);
            }
        }
    });
}

function renderMessengerMessages(messages) {
    const messagesArea = document.getElementById('messenger-messages-area');
    if (!messagesArea) return;

    if (!messages || messages.length === 0) {
        const defaultAvatarSvg = "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='48' height='48' viewBox='0 0 48 48'><rect width='48' height='48' rx='24' fill='%231c2632'/><text x='50%' y='55%' dominant-baseline='middle' text-anchor='middle' fill='%2387cefa' font-size='18' font-weight='bold'>👤</text></svg>";
        const isAdm = messengerActiveFriend ? isUserAdmin(messengerActiveFriend) : false;
        const badge = isAdm ? getTikTokVerifiedBadgeHtml() : '';
        const rawFriendName = messengerActiveFriend ? (messengerActiveFriend.displayName || messengerActiveFriend.username) : 'người bạn';
        const cleanFriendName = escapeHtml(rawFriendName.replace(' 😎', '').trim());
        const friendAvatar = messengerActiveFriend?.avatarUrl || defaultAvatarSvg;

        messagesArea.innerHTML = `
            <div style="text-align: center; margin: auto; padding: 40px 16px;">
                <div style="width: 72px; height: 72px; margin: 0 auto 14px auto; border-radius: 50%; overflow: hidden; border: 2px solid rgba(176, 224, 250,0.3);">
                    <img src="${friendAvatar}" style="width: 100%; height: 100%; object-fit: cover;" onerror="this.onerror=null; this.src='${defaultAvatarSvg}';">
                </div>
                <h4 style="margin: 0 0 6px 0; font-size: 17px; color: #fff; display: inline-flex; align-items: center; justify-content: center; gap: 4px;">${cleanFriendName}${badge}</h4>
                <p style="margin: 0; font-size: 13px; color: var(--text-muted);">Các bạn đã kết nối trên Messenger. Hãy gửi lời chào đầu tiên! 👋</p>
            </div>
        `;
        return;
    }

    const defaultAvatarSvg = "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='48' height='48' viewBox='0 0 48 48'><rect width='48' height='48' rx='24' fill='%231c2632'/><text x='50%' y='55%' dominant-baseline='middle' text-anchor='middle' fill='%2387cefa' font-size='18' font-weight='bold'>👤</text></svg>";
    const uid = currentUserId || localStorage.getItem('musiclive_user_id');
    let html = '';
    let lastDateStr = '';

    for (let i = 0; i < messages.length; i++) {
        const m = messages[i];
        const isMe = String(m.senderId) === String(uid);
        const dateStr = formatMessengerDateDivider(m.createdAt);

        if (dateStr && dateStr !== lastDateStr) {
            html += `<div class="messenger-date-divider">${dateStr}</div>`;
            lastDateStr = dateStr;
        }

        const isNextSameSender = (i < messages.length - 1) && (String(messages[i + 1].senderId) === String(m.senderId));
        const isPrevSameSender = (i > 0) && (String(messages[i - 1].senderId) === String(m.senderId)) && (formatMessengerDateDivider(messages[i - 1].createdAt) === dateStr);

        let clusterClass = '';
        if (isPrevSameSender && isNextSameSender) clusterClass = 'clustered-middle';
        else if (isPrevSameSender && !isNextSameSender) clusterClass = 'clustered-bottom';
        else if (!isPrevSameSender && isNextSameSender) clusterClass = 'clustered-top';

        const timeStr = formatMessengerTime(m.createdAt);
        const msgIdAttr = m.id ? `data-msg-id="${escapeHtml(String(m.id))}"` : '';
        const bubbleHtml = renderMessengerBubbleContent(m);

        if (isMe) {
            const isLastMsg = (i === messages.length - 1);
            const statusHtml = (isLastMsg && m.isRead) ? '<div class="messenger-read-status">Đã xem ✓✓</div>' : '';

            html += `
                <div class="messenger-msg-row me ${clusterClass}" ${msgIdAttr} title="${timeStr}">
                    ${bubbleHtml}
                    ${statusHtml}
                </div>
            `;
        } else {
            const showAvatar = !isNextSameSender;
            const friendAvatar = messengerActiveFriend?.avatarUrl || defaultAvatarSvg;

            html += `
                <div class="messenger-msg-row them ${clusterClass}" ${msgIdAttr} title="${timeStr}">
                    <div class="messenger-bubble-wrapper">
                        ${showAvatar 
                            ? `<img src="${friendAvatar}" alt="avatar" class="messenger-bubble-avatar" referrerpolicy="no-referrer" onerror="this.onerror=null; this.src='${defaultAvatarSvg}';">` 
                            : '<div class="messenger-bubble-avatar-spacer"></div>'}
                        ${bubbleHtml}
                    </div>
                </div>
            `;
        }
    }

    messagesArea.innerHTML = html;
    messagesArea.scrollTop = messagesArea.scrollHeight;
}

function renderMessengerBubbleContent(m) {
    const isThumbUp = (m.text === '👍' && !m.mediaUrl);
    if (m.mediaType === 'image' || (m.mediaUrl && m.mediaType !== 'voice')) {
        const captionHtml = m.text ? `<div class="messenger-media-caption">${escapeHtml(m.text)}</div>` : '';
        return `
            <div class="messenger-bubble media-bubble">
                <img src="${escapeHtml(m.mediaUrl)}" alt="Hình ảnh" class="messenger-media-img" loading="lazy" onclick="openImageLightbox(this.src)" onload="const ma = document.getElementById('messenger-messages-area'); if(ma) ma.scrollTop = ma.scrollHeight;">
                ${captionHtml}
            </div>
        `;
    } else if (m.mediaType === 'voice') {
        const safeAudioUrl = escapeHtml(m.mediaUrl || '');
        const durationSec = m.duration || 0;
        const durStr = durationSec > 0 ? formatVoiceDuration(durationSec) : '00:00';
        return `
            <div class="messenger-bubble voice-bubble">
                <div class="messenger-voice-player" id="voice-player-${m.id}" data-src="${safeAudioUrl}">
                    <button class="messenger-play-btn" id="voice-play-btn-${m.id}" onclick="togglePlayVoice('${m.id}', '${safeAudioUrl}', ${durationSec}, event)" title="Phát/Tạm dừng">
                        <span class="material-symbols-outlined" style="font-size:18px;">play_arrow</span>
                    </button>
                    <div class="messenger-voice-waveform" onclick="seekVoiceAudio('${m.id}', event)" title="Bấm để chuyển thời gian">
                        <div class="messenger-voice-bars" id="voice-bars-${m.id}">
                            <span style="height: 40%;"></span>
                            <span style="height: 70%;"></span>
                            <span style="height: 45%;"></span>
                            <span style="height: 90%;"></span>
                            <span style="height: 100%;"></span>
                            <span style="height: 60%;"></span>
                            <span style="height: 80%;"></span>
                            <span style="height: 50%;"></span>
                            <span style="height: 95%;"></span>
                            <span style="height: 70%;"></span>
                            <span style="height: 40%;"></span>
                            <span style="height: 65%;"></span>
                        </div>
                    </div>
                    <span class="messenger-voice-time" id="voice-duration-${m.id}">${durStr}</span>
                </div>
            </div>
        `;
    } else {
        return `
            <div class="messenger-bubble ${isThumbUp ? 'thumb-up' : ''}">
                ${isThumbUp ? '👍' : escapeHtml(m.text || '')}
            </div>
        `;
    }
}

function appendMessengerMessage(msg) {
    const messagesArea = document.getElementById('messenger-messages-area');
    if (!messagesArea || !messengerActiveFriend || !msg) return;

    if (msg.id && messagesArea.querySelector(`[data-msg-id="${msg.id}"]`)) {
        return;
    }

    const emptyNotice = messagesArea.querySelector('h4, p');
    if (emptyNotice && !messagesArea.querySelector('.messenger-msg-row')) {
        messagesArea.innerHTML = '';
    }

    // Remove any existing "Đã xem" indicator so only the very latest message can show it
    const existingStatuses = messagesArea.querySelectorAll('.messenger-read-status');
    existingStatuses.forEach(el => el.remove());

    const uid = currentUserId || localStorage.getItem('musiclive_user_id');
    const isMe = String(msg.senderId) === String(uid);
    const defaultAvatarSvg = "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='48' height='48' viewBox='0 0 48 48'><rect width='48' height='48' rx='24' fill='%231c2632'/><text x='50%' y='55%' dominant-baseline='middle' text-anchor='middle' fill='%2387cefa' font-size='18' font-weight='bold'>👤</text></svg>";
    const timeStr = formatMessengerTime(msg.createdAt);

    const fIdStr = String(messengerActiveFriend.id);
    if (messengerHistoryCache.has(fIdStr)) {
        const arr = messengerHistoryCache.get(fIdStr);
        if (!arr.some(m => String(m.id) === String(msg.id))) {
            arr.push(msg);
        }
    } else {
        messengerHistoryCache.set(fIdStr, [msg]);
    }

    let msgRow = document.createElement('div');
    if (msg.id) {
        msgRow.setAttribute('data-msg-id', String(msg.id));
    }
    const bubbleHtml = renderMessengerBubbleContent(msg);

    if (isMe) {
        msgRow.className = 'messenger-msg-row me';
        msgRow.title = timeStr;
        msgRow.innerHTML = bubbleHtml;
    } else {
        msgRow.className = 'messenger-msg-row them';
        msgRow.title = timeStr;
        const friendAvatar = messengerActiveFriend.avatarUrl || defaultAvatarSvg;
        msgRow.innerHTML = `
            <div class="messenger-bubble-wrapper">
                <img src="${friendAvatar}" alt="avatar" class="messenger-bubble-avatar" referrerpolicy="no-referrer" onerror="this.onerror=null; this.src='${defaultAvatarSvg}';">
                ${bubbleHtml}
            </div>
        `;
    }

    messagesArea.appendChild(msgRow);
    messagesArea.scrollTop = messagesArea.scrollHeight;
}

function sendMessengerMessage() {
    const uid = currentUserId || localStorage.getItem('musiclive_user_id');
    if (!uid || !messengerActiveFriend || !socket) return;

    const input = document.getElementById('messenger-text-input');
    if (!input) return;

    let text = input.value.trim();
    if (!text) {
        text = '👍';
    }

    input.value = '';
    input.style.height = 'auto';
    const sendIcon = document.getElementById('messenger-send-icon');
    if (sendIcon) sendIcon.innerText = 'thumb_up';

    if (messengerIsTyping) {
        messengerIsTyping = false;
        socket.emit('messenger:typing', { senderId: uid, receiverId: messengerActiveFriend.id, isTyping: false });
    }

    socket.emit('messenger:sendMessage', {
        senderId: uid,
        receiverId: messengerActiveFriend.id,
        text: text
    }, (res) => {
        if (res && res.success && res.message) {
            appendMessengerMessage(res.message);
            updateConversationLatestMessage(messengerActiveFriend.id, res.message);
        }
    });
}

function updateConversationLatestMessage(friendId, message) {
    let convo = messengerConversations.find(c => c.friend && String(c.friend.id) === String(friendId));
    if (!convo) {
        const friend = messengerFriends.find(f => String(f.id) === String(friendId)) || messengerActiveFriend;
        if (friend) {
            convo = {
                friend: friend,
                lastMessage: message,
                unreadCount: 0,
                updatedAt: message.createdAt
            };
            messengerConversations.unshift(convo);
        }
    } else {
        convo.lastMessage = message;
        convo.updatedAt = message.createdAt;
        messengerConversations = messengerConversations.filter(c => c !== convo);
        messengerConversations.unshift(convo);
    }
    renderMessengerList();
}

function handleMessengerInputTyping(textarea) {
    textarea.style.height = 'auto';
    textarea.style.height = Math.min(textarea.scrollHeight, 100) + 'px';

    const text = textarea.value.trim();
    const sendIcon = document.getElementById('messenger-send-icon');
    if (sendIcon) {
        sendIcon.innerText = text.length > 0 ? 'send' : 'thumb_up';
    }

    const uid = currentUserId || localStorage.getItem('musiclive_user_id');
    if (!uid || !messengerActiveFriend || !socket) return;

    if (!messengerIsTyping && text.length > 0) {
        messengerIsTyping = true;
        socket.emit('messenger:typing', { senderId: uid, receiverId: messengerActiveFriend.id, isTyping: true });
    }

    clearTimeout(messengerTypingTimeout);
    messengerTypingTimeout = setTimeout(() => {
        messengerIsTyping = false;
        if (messengerActiveFriend && socket) {
            socket.emit('messenger:typing', { senderId: uid, receiverId: messengerActiveFriend.id, isTyping: false });
        }
    }, 2500);
}

function handleMessengerInputKey(event) {
    if (event.key === 'Enter' && !event.shiftKey) {
        event.preventDefault();
        sendMessengerMessage();
    }
}

const MESSENGER_EMOJI_CATEGORIES = {
    smileys: {
        name: 'Mặt cười & Cảm xúc',
        emojis: [
            '😀','😃','😄','😁','😆','😅','🤣','😂','🙂','🙃','😉','😊','😇','🥰','😍','🤩',
            '😘','😗','😚','😙','😋','😛','😜','🤪','😝','🤑','🤗','🤭','🤫','🤔','🤐','🤨',
            '😐','😑','😶','😏','😒','🙄','😬','🤥','😌','😔','😪','🤤','😴','😷','🤒','🤕',
            '🤢','🤮','🤧','🥵','🥶','🥴','😵','🤯','🤠','🥳','😎','🤓','🧐','😕','😟','🙁',
            '😮','😯','😲','😳','🥺','😦','😧','😨','😰','😥','😢','😭','😱','😖','😣','😞',
            '😓','😩','😫','🥱','😤','😡','😠','🤬','😈','👿','💀','☠️','💩','🤡','👻','👽','🤖'
        ]
    },
    gestures: {
        name: 'Bàn tay & Cử chỉ',
        emojis: [
            '👍','👎','👊','✊','🤛','🤜','👏','🙌','👐','🤲','🤝','🙏','✌️','🤞','🤟','🤘',
            '🤙','👈','👉','👆','👇','☝️','✋','🤚','🖐️','🖖','👋','💅','🤳','💪','🦵',
            '🦶','👂','👃','👀','👁️','👅','👄','💋'
        ]
    },
    hearts: {
        name: 'Trái tim & Tình cảm',
        emojis: [
            '❤️','🧡','💛','💚','💙','💜','🖤','🤍','🤎','💔','❣️','💕','💞','💓','💗','💖',
            '💘','💝','💟','💌','🫀','💑','💐','🌹','🥀','🌺','🌷','🌸','🌼','🌻','✨','🌟',
            '💫','⭐'
        ]
    },
    party: {
        name: 'Tiệc tùng & Giải trí',
        emojis: [
            '🎉','🎊','🎈','🎂','🎁','🎇','🎆','🧨','💥','💯','🔥','🏆','🥇','🥈','🥉','👑',
            '🎯','🎮','🎲','🎵','🎶','🎤','🎧','🎸','🎹','🎬','🎨','⚽','🏀','🏈','⚾','🎾','🎱'
        ]
    },
    animals: {
        name: 'Động vật & Thiên nhiên',
        emojis: [
            '🐶','🐱','🐭','🐹','🐰','🦊','🐻','🐼','🐨','🐯','🦁','🐮','🐷','🐸','🐵','🐔',
            '🐧','🐦','🐤','🦆','🦅','🦉','🦇','🐺','🦄','🐝','🐛','🦋','🐌','🐞','🌞','🌙',
            '⛅','🌈','⚡','❄️','⛄'
        ]
    },
    food: {
        name: 'Đồ ăn & Thức uống',
        emojis: [
            '🍏','🍎','🍐','🍊','🍋','🍌','🍉','🍇','🍓','🫐','🍒','🍑','🥭','🍍','🥥','🥑',
            '🍕','🍔','🍟','🌭','🍿','🥓','🍳','🥞','🧇','🧀','🥗','🍜','🍣','🍦','🍧','🍨',
            '🍩','🍪','🎂','🍰','🍫','☕','🧋','🍵','🍺','🍻','🥂','🍷','🍾'
        ]
    }
};

function initMessengerEmojiPicker() {
    const bodyEl = document.getElementById('messenger-emoji-body');
    if (!bodyEl || bodyEl.dataset.initialized === 'true') return;

    let html = '';
    for (const [catKey, catData] of Object.entries(MESSENGER_EMOJI_CATEGORIES)) {
        html += `<div class="messenger-emoji-category-title" id="emoji-cat-${catKey}">${catData.name}</div>`;
        html += '<div class="messenger-emoji-grid">';
        for (const emoji of catData.emojis) {
            html += `<span onclick="insertMessengerEmoji('${emoji}')" title="${emoji}">${emoji}</span>`;
        }
        html += '</div>';
    }
    bodyEl.innerHTML = html;
    bodyEl.dataset.initialized = 'true';
}

function switchMessengerEmojiCategory(catKey) {
    initMessengerEmojiPicker();
    document.querySelectorAll('.messenger-emoji-tab').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.cat === catKey);
    });
    const target = document.getElementById('emoji-cat-' + catKey);
    if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
}

function toggleMessengerEmojiPicker(event) {
    if (event) event.stopPropagation();
    const picker = document.getElementById('messenger-emoji-picker');
    if (!picker) return;
    const isOpening = picker.classList.contains('hidden');
    if (isOpening) {
        initMessengerEmojiPicker();
        picker.classList.remove('hidden');
    } else {
        picker.classList.add('hidden');
    }
}

function insertMessengerEmoji(emoji) {
    const input = document.getElementById('messenger-text-input');
    if (!input) return;

    const start = input.selectionStart;
    const end = input.selectionEnd;
    const val = input.value;
    if (typeof start === 'number' && typeof end === 'number') {
        input.value = val.substring(0, start) + emoji + val.substring(end);
        input.selectionStart = input.selectionEnd = start + emoji.length;
    } else {
        input.value += emoji;
    }

    input.focus();
    handleMessengerInputTyping(input);
}

function triggerMessengerImageSelect() {
    const input = document.getElementById('messenger-image-file-input');
    if (input) input.click();
}

async function handleMessengerImageSelect(event) {
    const originalFile = event.target.files && event.target.files[0];
    if (!originalFile) return;
    event.target.value = '';

    const uid = currentUserId || localStorage.getItem('musiclive_user_id');
    if (!uid || !messengerActiveFriend || !socket) return;

    if (!originalFile.type.startsWith('image/')) {
        alert('Vui lòng chọn tệp hình ảnh!');
        return;
    }

    const imgBtn = document.getElementById('btn-messenger-image');
    const originalBtnHtml = imgBtn ? imgBtn.innerHTML : '';
    if (imgBtn) {
        imgBtn.innerHTML = '<span class="material-symbols-outlined spin" style="font-size:20px;">sync</span>';
        imgBtn.disabled = true;
    }

    try {
        const file = await compressImage(originalFile);
        const fileExt = file.name ? file.name.split('.').pop() : 'jpg';
        const fileName = `img_dm_${Date.now()}_${Math.random().toString(36).substring(2, 7)}.${fileExt}`;
        let publicUrl = '';

        if (typeof supabase !== 'undefined' && supabase.createClient) {
            try {
                const supabaseStorage = supabase.createClient('https://wnioetdrphkdylkoybsu.supabase.co', 'sb_publishable_p0VSduH3epzQVUdvAf2kPQ_aoWk_l1T');
                const { data, error } = await supabaseStorage.storage.from('chat_media').upload(fileName, file, {
                    contentType: file.type,
                    upsert: false
                });
                if (!error && data) {
                    const { data: urlData } = supabaseStorage.storage.from('chat_media').getPublicUrl(fileName);
                    publicUrl = urlData ? urlData.publicUrl : '';
                }
            } catch (e) { }
        }

        if (!publicUrl) {
            publicUrl = await new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => resolve(reader.result);
                reader.onerror = reject;
                reader.readAsDataURL(file);
            });
        }

        socket.emit('messenger:sendMessage', {
            senderId: uid,
            receiverId: messengerActiveFriend.id,
            text: '',
            mediaUrl: publicUrl,
            mediaType: 'image'
        }, (res) => {
            if (res && res.success && res.message) {
                appendMessengerMessage(res.message);
                updateConversationLatestMessage(messengerActiveFriend.id, res.message);
            }
        });
    } catch (err) {
        console.error('Lỗi khi gửi ảnh qua Messenger:', err);
        alert('Không thể gửi ảnh! Vui lòng thử lại.');
    } finally {
        if (imgBtn) {
            imgBtn.innerHTML = originalBtnHtml;
            imgBtn.disabled = false;
        }
    }
}

let messengerMediaRecorder = null;
let messengerAudioChunks = [];
let messengerVoiceStream = null;
let messengerVoiceTimerInterval = null;
let messengerVoiceSeconds = 0;

async function startMessengerVoiceRecording() {
    const uid = currentUserId || localStorage.getItem('musiclive_user_id');
    if (!uid || !messengerActiveFriend || !socket) return;

    try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        messengerVoiceStream = stream;
        messengerAudioChunks = [];

        let options = { audioBitsPerSecond: 128000 };
        if (typeof MediaRecorder !== 'undefined') {
            if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) {
                options.mimeType = 'audio/webm;codecs=opus';
            } else if (MediaRecorder.isTypeSupported('audio/ogg;codecs=opus')) {
                options.mimeType = 'audio/ogg;codecs=opus';
            } else if (MediaRecorder.isTypeSupported('audio/mp4')) {
                options.mimeType = 'audio/mp4';
            }
        }

        messengerMediaRecorder = new MediaRecorder(stream, options);
        messengerMediaRecorder.ondataavailable = (e) => {
            if (e.data && e.data.size > 0) {
                messengerAudioChunks.push(e.data);
            }
        };

        messengerMediaRecorder.start(100);
        messengerVoiceSeconds = 0;

        const inputWrap = document.getElementById('messenger-input-wrap');
        const voiceBar = document.getElementById('messenger-voice-bar');
        const sendBtn = document.getElementById('btn-messenger-send');
        const timerEl = document.getElementById('messenger-voice-timer');

        if (inputWrap) inputWrap.classList.add('hidden');
        if (voiceBar) voiceBar.classList.remove('hidden');
        if (sendBtn) sendBtn.classList.add('hidden');
        if (timerEl) timerEl.innerText = '00:00';

        if (messengerVoiceTimerInterval) clearInterval(messengerVoiceTimerInterval);
        messengerVoiceTimerInterval = setInterval(() => {
            messengerVoiceSeconds++;
            if (timerEl) timerEl.innerText = formatVoiceDuration(messengerVoiceSeconds);
            if (messengerVoiceSeconds >= 120) {
                finishMessengerVoiceRecording();
            }
        }, 1000);

    } catch (err) {
        console.error('Lỗi micro Messenger:', err);
        alert('Không thể mở micro! Vui lòng cho phép quyền sử dụng micro trên trình duyệt.');
        cleanupMessengerVoiceState();
    }
}

function cleanupMessengerVoiceState() {
    if (messengerVoiceTimerInterval) {
        clearInterval(messengerVoiceTimerInterval);
        messengerVoiceTimerInterval = null;
    }
    if (messengerMediaRecorder && messengerMediaRecorder.state !== 'inactive') {
        try { messengerMediaRecorder.stop(); } catch (e) { }
    }
    if (messengerVoiceStream) {
        messengerVoiceStream.getTracks().forEach(t => t.stop());
        messengerVoiceStream = null;
    }
    messengerMediaRecorder = null;
    messengerAudioChunks = [];
    messengerVoiceSeconds = 0;

    const inputWrap = document.getElementById('messenger-input-wrap');
    const voiceBar = document.getElementById('messenger-voice-bar');
    const sendBtn = document.getElementById('btn-messenger-send');

    if (inputWrap) inputWrap.classList.remove('hidden');
    if (voiceBar) voiceBar.classList.add('hidden');
    if (sendBtn) sendBtn.classList.remove('hidden');
}

function cancelMessengerVoiceRecording() {
    cleanupMessengerVoiceState();
}

async function finishMessengerVoiceRecording() {
    if (!messengerMediaRecorder || messengerMediaRecorder.state === 'inactive') {
        cleanupMessengerVoiceState();
        return;
    }

    const duration = messengerVoiceSeconds;
    if (duration < 1) {
        cleanupMessengerVoiceState();
        return;
    }

    messengerMediaRecorder.onstop = async () => {
        const mimeType = messengerMediaRecorder.mimeType || 'audio/webm';
        const audioBlob = new Blob(messengerAudioChunks, { type: mimeType });
        cleanupMessengerVoiceState();
        await sendMessengerVoiceBlob(audioBlob, duration);
    };

    try {
        messengerMediaRecorder.stop();
    } catch (e) {
        cleanupMessengerVoiceState();
    }
}

async function sendMessengerVoiceBlob(audioBlob, duration) {
    const uid = currentUserId || localStorage.getItem('musiclive_user_id');
    if (!uid || !messengerActiveFriend || !socket) return;

    let publicUrl = '';
    const fileExt = audioBlob.type.includes('mp4') ? 'mp4' : (audioBlob.type.includes('ogg') ? 'ogg' : 'webm');
    const fileName = `voice_dm_${Date.now()}_${Math.random().toString(36).substring(2, 7)}.${fileExt}`;

    if (typeof supabase !== 'undefined' && supabase.createClient) {
        try {
            const supabaseStorage = supabase.createClient('https://wnioetdrphkdylkoybsu.supabase.co', 'sb_publishable_p0VSduH3epzQVUdvAf2kPQ_aoWk_l1T');
            const { data, error } = await supabaseStorage.storage.from('chat_media').upload(fileName, audioBlob, {
                contentType: audioBlob.type,
                upsert: false
            });
            if (!error && data) {
                const { data: urlData } = supabaseStorage.storage.from('chat_media').getPublicUrl(fileName);
                publicUrl = urlData ? urlData.publicUrl : '';
            }
        } catch (e) { }
    }

    if (!publicUrl) {
        publicUrl = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = reject;
            reader.readAsDataURL(audioBlob);
        });
    }

    socket.emit('messenger:sendMessage', {
        senderId: uid,
        receiverId: messengerActiveFriend.id,
        text: '',
        mediaUrl: publicUrl,
        mediaType: 'voice',
        duration: duration
    }, (res) => {
        if (res && res.success && res.message) {
            appendMessengerMessage(res.message);
            updateConversationLatestMessage(messengerActiveFriend.id, res.message);
        }
    });
}

function toggleMessengerFriendMenu() {
    const menu = document.getElementById('messenger-friend-menu');
    if (menu) menu.classList.toggle('hidden');
}

document.addEventListener('click', (e) => {
    const menu = document.getElementById('messenger-friend-menu');
    const btn = document.getElementById('btn-friend-menu');
    if (menu && !menu.classList.contains('hidden')) {
        if (btn && !btn.contains(e.target) && !menu.contains(e.target)) {
            menu.classList.add('hidden');
        }
    }
    const emojiPicker = document.getElementById('messenger-emoji-picker');
    const emojiBtn = document.getElementById('btn-messenger-emoji');
    if (emojiPicker && !emojiPicker.classList.contains('hidden')) {
        if (!emojiPicker.contains(e.target) && (!emojiBtn || !emojiBtn.contains(e.target))) {
            emojiPicker.classList.add('hidden');
        }
    }
});

function handleUnfriendActiveFriend() {
    if (!messengerActiveFriend) return;
    toggleMessengerFriendMenu();
    confirmUnfriend(messengerActiveFriend.id, messengerActiveFriend.displayName || messengerActiveFriend.username);
}

function confirmUnfriend(friendId, friendName) {
    if (!confirm(`Bạn có chắc chắn muốn hủy kết bạn với [${friendName}] không?`)) return;

    const uid = currentUserId || localStorage.getItem('musiclive_user_id');
    if (!uid || !socket) return;

    socket.emit('messenger:unfriend', { userId: uid, friendId }, (res) => {
        if (res && res.success) {
            messengerFriends = messengerFriends.filter(f => String(f.id) !== String(friendId));
            messengerConversations = messengerConversations.filter(c => c.friend && String(c.friend.id) !== String(friendId));
            if (messengerActiveFriend && String(messengerActiveFriend.id) === String(friendId)) {
                messengerActiveFriend = null;
                const emptyState = document.getElementById('messenger-empty-state');
                const chatBox = document.getElementById('messenger-chat-box');
                if (emptyState) emptyState.classList.remove('hidden');
                if (chatBox) chatBox.classList.add('hidden');
                closeMessengerMobileChat();
            }
            updateMessengerBadges();
            renderMessengerList();
            if (typeof showToastNotification === 'function') {
                showToastNotification(`Đã hủy kết bạn với ${friendName}`);
            }
        }
    });
}

function playMessengerPopSound() {
    if (typeof soundEnabled !== 'undefined' && !soundEnabled) return;
    try {
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        const now = ctx.currentTime;

        const osc1 = ctx.createOscillator();
        const gain1 = ctx.createGain();
        osc1.type = 'sine';
        osc1.frequency.setValueAtTime(587.33, now);
        gain1.gain.setValueAtTime(0.12, now);
        gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        osc1.connect(gain1);
        gain1.connect(ctx.destination);
        osc1.start(now);
        osc1.stop(now + 0.12);

        const osc2 = ctx.createOscillator();
        const gain2 = ctx.createGain();
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(880, now + 0.08);
        gain2.gain.setValueAtTime(0.15, now + 0.08);
        gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
        osc2.connect(gain2);
        gain2.connect(ctx.destination);
        osc2.start(now + 0.08);
        osc2.stop(now + 0.25);
    } catch (e) { }
}

let messengerSearchUserCache = new Map();
let messengerLastSearchQuery = '';

function openAddFriendModal() {
    const modal = document.getElementById('add-friend-modal');
    if (!modal) return;
    modal.classList.remove('hidden');
    setTimeout(() => { if (window.LiquidGlass) window.LiquidGlass.refresh(); }, 50);
    messengerLastSearchQuery = '';
    const input = document.getElementById('add-friend-search-input');
    if (input) {
        input.value = '';
        input.focus();
    }
    const resultsList = document.getElementById('add-friend-results-list');
    if (resultsList) {
        resultsList.innerHTML = `
            <div style="text-align: center; color: var(--text-muted); padding: 40px 16px; font-size: 13.5px;">
                <span class="material-symbols-outlined" style="font-size: 40px; color: rgba(255,255,255,0.2); display: block; margin-bottom: 8px;">person_search</span>
                Nhập tên hoặc email người dùng để tìm kiếm và kết bạn
            </div>
        `;
    }
}

function closeAddFriendModal() {
    const modal = document.getElementById('add-friend-modal');
    if (modal) modal.classList.add('hidden');
}

function handleSearchUsersToAddFriend(query) {
    const q = (query || '').trim();
    if (q === messengerLastSearchQuery && q !== '') return;
    clearTimeout(messengerSearchDebounce);

    const resultsList = document.getElementById('add-friend-results-list');
    if (!resultsList) return;

    if (!q) {
        messengerLastSearchQuery = '';
        resultsList.innerHTML = `
            <div style="text-align: center; color: var(--text-muted); padding: 40px 16px; font-size: 13.5px;">
                <span class="material-symbols-outlined" style="font-size: 40px; color: rgba(255,255,255,0.2); display: block; margin-bottom: 8px;">person_search</span>
                Nhập tên hoặc email người dùng để tìm kiếm và kết bạn
            </div>
        `;
        return;
    }

    // Keep existing results visible while typing to prevent click target destruction
    if (!resultsList.querySelector('.messenger-friend-item')) {
        resultsList.innerHTML = '<div style="text-align: center; color: var(--text-muted); padding: 30px; font-size: 13px;"><span class="material-symbols-outlined" style="font-size: 20px; animation: spin 1s linear infinite; vertical-align: middle; margin-right: 6px;">sync</span>Đang tìm kiếm...</div>';
    }

    messengerSearchDebounce = setTimeout(() => {
        messengerLastSearchQuery = q;
        const uid = currentUserId || localStorage.getItem('musiclive_user_id');
        if (!socket) return;
        socket.emit('messenger:searchUsers', { query: q, currentUserId: uid }, (res) => {
            renderSearchUsersResults(res?.results || []);
        });
    }, 300);
}

function openDirectChatFromSearch(targetUserId) {
    const userObj = messengerSearchUserCache.get(String(targetUserId));
    closeAddFriendModal();
    showTab('messenger');
    selectMessengerConversation(targetUserId, userObj);
}

function openDirectChatFromOnline(targetUserId) {
    const userObj = messengerOnlineUsersCache.get(String(targetUserId));
    selectMessengerConversation(targetUserId, userObj);
}

function renderSearchUsersResults(users) {
    const resultsList = document.getElementById('add-friend-results-list');
    if (!resultsList) return;

    if (!users || users.length === 0) {
        resultsList.innerHTML = `
            <div style="text-align: center; color: var(--text-muted); padding: 40px 16px; font-size: 13.5px;">
                <span class="material-symbols-outlined" style="font-size: 38px; color: rgba(255,255,255,0.2); display: block; margin-bottom: 8px;">search_off</span>
                Không tìm thấy người dùng nào phù hợp.
            </div>
        `;
        return;
    }

    const defaultAvatarSvg = "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='48' height='48' viewBox='0 0 48 48'><rect width='48' height='48' rx='24' fill='%231c2632'/><text x='50%' y='55%' dominant-baseline='middle' text-anchor='middle' fill='%2387cefa' font-size='18' font-weight='bold'>👤</text></svg>";

    users.forEach(u => messengerSearchUserCache.set(String(u.id), u));

    resultsList.innerHTML = users.map(u => {
        const avatarSrc = u.avatarUrl || defaultAvatarSvg;
        let actionBtn = '';
        const isFriend = u.relationship === 'friends';

        if (isFriend) {
            actionBtn = `
                <button type="button" class="messenger-action-icon-btn" style="color: #2ed573; border-color: rgba(46,213,115,0.4);" title="Nhắn tin" onclick="event.stopPropagation(); openDirectChatFromSearch('${u.id}')">
                    <span class="material-symbols-outlined" style="font-size: 18px;">chat</span>
                </button>
            `;
        } else if (u.relationship === 'pending_sent') {
            actionBtn = `
                <button type="button" class="settings-btn-secondary" style="font-size: 12px; padding: 6px 10px; opacity: 0.7; cursor: default;" disabled>
                    <span class="material-symbols-outlined" style="font-size: 14px;">hourglass_empty</span> Đã gửi lời mời
                </button>
            `;
        } else if (u.relationship === 'pending_received') {
            actionBtn = `
                <button type="button" class="messenger-req-btn-accept" onclick="event.stopPropagation(); respondFriendRequest('${u.friendshipId}', 'accept'); closeAddFriendModal();">
                    <span class="material-symbols-outlined" style="font-size: 14px;">check</span> Chấp nhận
                </button>
            `;
        } else {
            actionBtn = `
                <button type="button" class="messenger-primary-pill-btn" style="padding: 6px 14px; font-size: 12.5px;" onclick="event.stopPropagation(); sendFriendRequest('${u.id}', this)">
                    <span class="material-symbols-outlined" style="font-size: 16px;">person_add</span> Kết bạn
                </button>
            `;
        }

        const rowClickAttr = isFriend ? `onclick="openDirectChatFromSearch('${u.id}')" style="cursor: pointer;"` : '';
        const isAdm = isUserAdmin(u);
        const badgeHtml = isAdm ? getTikTokVerifiedBadgeHtml() : '';
        const rawName = u.displayName || u.username || 'Người dùng';
        const cleanName = escapeHtml(rawName.replace(' 😎', '').trim());

        return `
            <div class="messenger-friend-item" ${rowClickAttr}>
                <div class="messenger-avatar-wrap">
                    <img src="${avatarSrc}" alt="avatar" class="messenger-avatar-img" referrerpolicy="no-referrer" onerror="this.onerror=null; this.src='${defaultAvatarSvg}';">
                    <span class="messenger-online-dot ${u.online ? 'online' : ''}"></span>
                </div>
                <div class="messenger-convo-info">
                    <div class="messenger-convo-name" style="color: ${u.nameColor || '#ffffff'};">${cleanName}${badgeHtml}</div>
                    <div class="messenger-convo-snippet">@${escapeHtml(u.username || 'user')}</div>
                </div>
                <div>${actionBtn}</div>
            </div>
        `;
    }).join('');
}

function sendFriendRequest(targetUserId, btnEl) {
    const uid = currentUserId || localStorage.getItem('musiclive_user_id');
    if (!uid || !socket) return;

    if (btnEl) {
        btnEl.disabled = true;
        btnEl.innerHTML = '<span class="material-symbols-outlined" style="font-size: 14px;">hourglass_empty</span> Đang gửi...';
    }

    socket.emit('messenger:sendFriendRequest', { senderId: uid, targetUserId }, (res) => {
        if (res && res.success) {
            if (btnEl) {
                btnEl.outerHTML = `
                    <button type="button" class="settings-btn-secondary" style="font-size: 12px; padding: 6px 10px; opacity: 0.7; cursor: default;" disabled>
                        <span class="material-symbols-outlined" style="font-size: 14px;">hourglass_empty</span> Đã gửi lời mời
                    </button>
                `;
            }
            if (res.action === 'accept') {
                if (typeof showToastNotification === 'function') {
                    showToastNotification('🎉 Hai bạn đã chính thức trở thành bạn bè!');
                }
            } else {
                if (typeof showToastNotification === 'function') {
                    showToastNotification('Đã gửi lời mời kết bạn thành công!');
                }
            }
            initMessenger();
        } else {
            alert(res?.error || 'Không thể gửi lời mời kết bạn');
            if (btnEl) btnEl.disabled = false;
        }
    });
}

function respondFriendRequest(friendshipId, action) {
    const uid = currentUserId || localStorage.getItem('musiclive_user_id');
    if (!uid || !socket) return;

    socket.emit('messenger:respondFriendRequest', { friendshipId, action, userId: uid }, (res) => {
        if (res && res.success) {
            if (action === 'accept') {
                if (typeof showToastNotification === 'function') {
                    showToastNotification('🎉 Đã chấp nhận lời mời kết bạn!');
                }
            } else {
                if (typeof showToastNotification === 'function') {
                    showToastNotification('Đã từ chối lời mời kết bạn');
                }
            }
            initMessenger();
        }
    });
}

function registerMessengerSocketListeners() {
    if (!socket) return;

    socket.on('messenger:initResult', handleMessengerInitResult);

    socket.on('messenger:receiveMessage', (msg) => {
        const uid = currentUserId || localStorage.getItem('musiclive_user_id');
        if (!uid) return;

        playMessengerPopSound();

        if (messengerActiveFriend && String(messengerActiveFriend.id) === String(msg.senderId)) {
            appendMessengerMessage(msg);
            socket.emit('messenger:markRead', { userId: uid, friendId: msg.senderId });
            updateConversationLatestMessage(msg.senderId, msg);
        } else {
            let convo = messengerConversations.find(c => c.friend && String(c.friend.id) === String(msg.senderId));
            if (convo) {
                convo.unreadCount = (convo.unreadCount || 0) + 1;
                convo.lastMessage = msg;
                convo.updatedAt = msg.createdAt;
                messengerConversations = messengerConversations.filter(c => c !== convo);
                messengerConversations.unshift(convo);
            } else {
                initMessenger();
            }
            updateMessengerBadges();
            renderMessengerList();
        }
    });

    socket.on('messenger:messageSent', (msg) => {
        const uid = currentUserId || localStorage.getItem('musiclive_user_id');
        if (!uid) return;

        if (messengerActiveFriend && String(messengerActiveFriend.id) === String(msg.receiverId)) {
            appendMessengerMessage(msg);
        }
        updateConversationLatestMessage(msg.receiverId, msg);
    });

    socket.on('messenger:historyResult', (data) => {
        const { friendId, messages } = data || {};
        if (friendId && Array.isArray(messages)) {
            const fIdStr = String(friendId);
            const existing = messengerHistoryCache.get(fIdStr) || [];
            const map = new Map();
            for (const m of existing) {
                if (m && m.id) map.set(String(m.id), m);
            }
            for (const m of messages) {
                if (m && m.id) map.set(String(m.id), m);
            }
            const merged = Array.from(map.values());
            merged.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));

            messengerHistoryCache.set(fIdStr, merged);
            if (messengerActiveFriend && String(messengerActiveFriend.id) === fIdStr) {
                renderMessengerMessages(merged);
            }
        }
    });

    socket.on('messenger:messagesRead', (data) => {
        const { readerId } = data || {};
        if (messengerActiveFriend && String(messengerActiveFriend.id) === String(readerId)) {
            const fIdStr = String(messengerActiveFriend.id);
            if (messengerHistoryCache.has(fIdStr)) {
                const arr = messengerHistoryCache.get(fIdStr);
                arr.forEach(m => {
                    if (String(m.receiverId) === fIdStr) m.isRead = true;
                });
            }

            const messagesArea = document.getElementById('messenger-messages-area');
            if (!messagesArea) return;

            // Remove any and all existing "Đã xem" indicators to ensure strictly at most 1
            const existingStatuses = messagesArea.querySelectorAll('.messenger-read-status');
            existingStatuses.forEach(el => el.remove());

            // Only add "Đã xem" if the very last message in the chat is sent by me
            const lastRow = messagesArea.querySelector('.messenger-msg-row:last-child');
            if (lastRow && lastRow.classList.contains('me')) {
                const statusDiv = document.createElement('div');
                statusDiv.className = 'messenger-read-status';
                statusDiv.textContent = 'Đã xem ✓✓';
                lastRow.appendChild(statusDiv);
                messagesArea.scrollTop = messagesArea.scrollHeight;
            }
        }
    });

    socket.on('messenger:userTyping', (data) => {
        const { senderId, isTyping } = data || {};
        if (messengerActiveFriend && String(messengerActiveFriend.id) === String(senderId)) {
            const typingEl = document.getElementById('messenger-typing-indicator');
            const avatarEl = document.getElementById('messenger-typing-avatar');
            if (typingEl) {
                if (isTyping) {
                    if (avatarEl) {
                        avatarEl.setAttribute('referrerpolicy', 'no-referrer');
                        avatarEl.src = messengerActiveFriend.avatarUrl || "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24'><circle cx='12' cy='12' r='12' fill='%231c2632'/></svg>";
                    }
                    typingEl.classList.remove('hidden');
                    const messagesArea = document.getElementById('messenger-messages-area');
                    if (messagesArea) messagesArea.scrollTop = messagesArea.scrollHeight;
                } else {
                    typingEl.classList.add('hidden');
                }
            }
        }
    });

    socket.on('messenger:userOnline', (data) => {
        const { userId, online } = data || {};
        if (!userId) return;
        const sId = String(userId);
        if (online) {
            messengerOnlineUserIds.add(sId);
        } else {
            messengerOnlineUserIds.delete(sId);
        }

        messengerFriends.forEach(f => {
            if (String(f.id) === sId) f.online = online;
        });
        messengerConversations.forEach(c => {
            if (c.friend && String(c.friend.id) === sId) c.friend.online = online;
        });

        if (messengerActiveFriend && String(messengerActiveFriend.id) === sId) {
            messengerActiveFriend.online = online;
            updateMessengerChatHeader();
        }

        renderMessengerList();
        refreshMessengerOnlineUsers();
    });

    socket.on('messenger:friendRequestReceived', (data) => {
        messengerPendingRequests.unshift(data);
        updateMessengerBadges();
        renderMessengerList();
        playMessengerPopSound();
        if (typeof showToastNotification === 'function') {
            const senderName = data.sender?.displayName || data.sender?.username || 'Người dùng';
            showToastNotification(`🔔 [${senderName}] đã gửi cho bạn một lời mời kết bạn!`);
        }
    });

    socket.on('messenger:friendRequestAccepted', (data) => {
        initMessenger();
        playMessengerPopSound();
        if (typeof showToastNotification === 'function') {
            const fName = data.friend?.displayName || data.friend?.username || 'Bạn bè';
            showToastNotification(`🎉 [${fName}] đã chấp nhận lời mời kết bạn!`);
        }
    });

    socket.on('messenger:friendRequestDeclined', (data) => {
        initMessenger();
    });

    socket.on('messenger:unfriended', (data) => {
        initMessenger();
    });
}

// Automatically register listeners when script loads
if (typeof socket !== 'undefined') {
    registerMessengerSocketListeners();
}


/* ==========================================================================
   PREMIUM ACCOUNT SYSTEM & LIVE ROOM INTERACTION SUITE
   (1. Premium Gating, 2. Live Dedication, 3. Live Poll, 4. Shareable Song Card)
   ========================================================================== */

window.myIsPremium = false;
let selectedDedicationTheme = 'ice';
let selectedSongCardTheme = 'midnight';
let liveDedicationTimer = null;
let cachedSongCoverImg = null;
let cachedSongCoverVid = '';

function isCurrentUserPremium() {
    if (typeof myRole !== 'undefined' && (myRole === 'admin' || myRole === 'premium' || myRole === 'plus')) return true;
    if (window.myIsPremium) return true;
    return false;
}

function applyPremiumAccessUI() {
    const isPrem = isCurrentUserPremium();
    window.myIsPremium = isPrem;
    const isAdmin = (myRole === 'admin');
    const canSeek = canCurrentUserSeekVideo();
    document.body.classList.toggle('can-seek-video', canSeek);
    document.getElementById('btn-sp-play-toggle')?.classList.toggle('hidden', !canSeek);
    if (canSeek) {
        const pEl = document.getElementById('player-container');
        if (pEl) pEl.style.pointerEvents = 'auto';
    }

    // Hiện mục Quản lý VIP và Kho Đoán hình ở Sidebar - CHỈ DÀNH CHO ADMIN
    const sidebarPremAdmin = document.getElementById('sidebar-premium-admin');
    if (sidebarPremAdmin) {
        sidebarPremAdmin.classList.toggle('hidden', !isAdmin);
    }
    const sidebarQuizAdmin = document.getElementById('sidebar-quiz-admin');
    if (sidebarQuizAdmin) {
        sidebarQuizAdmin.classList.toggle('hidden', !isAdmin);
    }

    if (!isAdmin) {
        const premAdminCol = document.getElementById('premium-admin-column');
        if (premAdminCol && !premAdminCol.classList.contains('hidden')) {
            showTab('home');
        }
        const quizAdminCol = document.getElementById('quiz-admin-column');
        if (quizAdminCol && !quizAdminCol.classList.contains('hidden')) {
            showTab('home');
        }
    }

    // Ẩn/Hiện các tab ngoài Trang chủ tùy theo quyền Member hay Premium (Tin nhắn mở cho cả Member)
    const restrictedTabs = ['history', 'top', 'feedback'];
    restrictedTabs.forEach(tabName => {
        const sbItem = document.querySelector(`.sidebar-item[data-tab="${tabName}"]`);
        if (sbItem) {
            sbItem.classList.toggle('premium-hidden-tab', !isPrem);
        }
    });

    const sbMsgItem = document.querySelector('.sidebar-item[data-tab="messenger"]');
    if (sbMsgItem) {
        sbMsgItem.classList.remove('premium-hidden-tab');
    }

    const navMsgBtn = document.getElementById('navbar-messenger-btn');
    if (navMsgBtn) {
        navMsgBtn.classList.remove('premium-hidden-tab');
    }

    // Cập nhật nút Nâng cấp Premium ở Sidebar & Navbar
    const sbUpgrade = document.getElementById('sidebar-upgrade-premium');
    const sbPremLabel = document.getElementById('sidebar-premium-label');
    if (sbUpgrade) {
        sbUpgrade.classList.toggle('is-premium-active', isPrem);
        if (sbPremLabel) {
            sbPremLabel.textContent = isPrem
                ? (myRole === 'admin' ? 'Admin Premium' : (myRole === 'plus' ? 'Đã mở khóa Plus' : 'Đã mở khóa Premium'))
                : 'Nâng cấp gói VIP';
        }
    }

    const navPremBtn = document.getElementById('navbar-premium-btn');
    const navPremLabel = document.getElementById('navbar-premium-label');
    if (navPremBtn) {
        navPremBtn.classList.toggle('is-premium-active', isPrem);
        if (navPremLabel) {
            navPremLabel.textContent = isPrem
                ? (myRole === 'admin' ? 'ADMIN VIP' : (myRole === 'plus' ? 'PLUS' : 'PREMIUM'))
                : 'Nâng cấp VIP';
        }
    }

    // Nếu là Member mà đang đứng ở tab bị giới hạn -> đưa về Trang chủ (trừ tab Tin nhắn)
    if (!isPrem) {
        const homeCol = document.getElementById('left-column');
        const msgCol = document.getElementById('messenger-column');
        const isInMessenger = msgCol && !msgCol.classList.contains('hidden');
        if (homeCol && homeCol.classList.contains('not-home') && !isInMessenger) {
            showTab('home');
        }
    }
}

function openDialogSafe(dialogEl) {
    if (!dialogEl) return;
    if (typeof dialogEl.showModal === 'function') {
        if (!dialogEl.open) dialogEl.showModal();
    } else {
        dialogEl.setAttribute('open', '');
    }
}

function closeDialogSafe(dialogEl) {
    if (!dialogEl) return;
    if (typeof dialogEl.close === 'function' && dialogEl.open) {
        dialogEl.close();
    } else {
        dialogEl.removeAttribute('open');
    }
}

// Đóng <dialog> khi bấm ra vùng backdrop bên ngoài
document.addEventListener('click', (e) => {
    const dlg = e.target;
    if (dlg && dlg.tagName === 'DIALOG' && dlg.classList.contains('modern-app-dialog')) {
        const rect = dlg.getBoundingClientRect();
        const clickedInDialog = (
            rect.top <= e.clientY && e.clientY <= rect.top + rect.height &&
            rect.left <= e.clientX && e.clientX <= rect.left + rect.width
        );
        if (!clickedInDialog) {
            closeDialogSafe(dlg);
        }
    }
});

let currentVietqrPublicConfig = {
    bankId: 'MB',
    bankName: 'MB Bank (Ngân hàng Quân Đội)',
    accountNo: '0987654321',
    accountName: 'CHU TRAM NHAC 2937 ML',
    plusAmount: 19000,
    amount: 29000,
    template: 'compact2',
    transferPrefix: 'VIP2937'
};
let currentMyPendingRequest = null;

function getSelectedUpgradeAmount(cfg) {
    const c = cfg || currentVietqrPublicConfig;
    return selectedUpgradeTier === 'plus'
        ? Math.max(1000, Number(c.plusAmount) || 19000)
        : Math.max(1000, Number(c.amount) || 29000);
}

function buildClientVietqrUrl(cfg, transferContent, overrideAmount) {
    const bankId = encodeURIComponent(String(cfg.bankId || 'MB').trim().toUpperCase());
    const accNo = encodeURIComponent(String(cfg.accountNo || '0987654321').replace(/\s+/g, '').trim());
    const tpl = encodeURIComponent(['compact2', 'compact', 'qr_only', 'print'].includes(cfg.template) ? cfg.template : 'compact2');
    const amount = Math.max(1000, Number(overrideAmount || cfg.amount) || 29000);
    const addInfo = encodeURIComponent(String(transferContent || 'VIP2937 MEMBER').trim());
    const accName = encodeURIComponent(String(cfg.accountName || 'CHU TRAM NHAC 2937 ML').trim().toUpperCase());
    return `https://img.vietqr.io/image/${bankId}-${accNo}-${tpl}.png?amount=${amount}&addInfo=${addInfo}&accountName=${accName}`;
}

function getClientDefaultTransferContent() {
    const prefix = String(currentVietqrPublicConfig.transferPrefix || 'VIP2937').toUpperCase();
    const rawName = (typeof myUsername !== 'undefined' && myUsername) || localStorage.getItem('musiclive_username') || 'MEMBER';
    const cleanSlug = String(rawName)
        .replace(/😎/g, '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/Đ/g, 'D')
        .replace(/[^a-zA-Z0-9]/g, '')
        .toUpperCase()
        .slice(0, 14) || 'MEMBER';
    const uid = (typeof currentUserId !== 'undefined' && currentUserId) || localStorage.getItem('musiclive_user_id') || '';
    const shortSuffix = uid ? String(uid).replace(/[^a-zA-Z0-9]/g, '').slice(0, 4).toUpperCase() : '';
    return `${prefix} ${cleanSlug}${shortSuffix ? ' ' + shortSuffix : ''}`.trim();
}

function renderVietqrCheckoutBox(cfg, transferContent, pendingReq) {
    if (cfg && typeof cfg === 'object') {
        currentVietqrPublicConfig = { ...currentVietqrPublicConfig, ...cfg };
    }
    if (pendingReq !== undefined) {
        currentMyPendingRequest = pendingReq;
    }

    const finalContent = (currentMyPendingRequest && currentMyPendingRequest.transferContent)
        || transferContent
        || getClientDefaultTransferContent();
    const plusAmt = Math.max(1000, Number(currentVietqrPublicConfig.plusAmount) || 19000);
    const premAmt = Math.max(1000, Number(currentVietqrPublicConfig.amount) || 29000);
    const amountNum = getSelectedUpgradeAmount(currentVietqrPublicConfig);
    const qrUrl = buildClientVietqrUrl(currentVietqrPublicConfig, finalContent, amountNum);

    const plusBadge = document.getElementById('vietqr-plus-price-badge');
    if (plusBadge) plusBadge.textContent = plusAmt.toLocaleString('vi-VN') + 'đ';
    const premBadge = document.getElementById('vietqr-premium-price-badge');
    if (premBadge) premBadge.textContent = premAmt.toLocaleString('vi-VN') + 'đ';

    const qrImg = document.getElementById('vietqr-checkout-img');
    if (qrImg) qrImg.src = qrUrl;

    const bankNameEl = document.getElementById('vietqr-bank-name');
    if (bankNameEl) bankNameEl.textContent = currentVietqrPublicConfig.bankName || currentVietqrPublicConfig.bankId || 'MB Bank';

    const accNoEl = document.getElementById('vietqr-account-no');
    if (accNoEl) accNoEl.textContent = currentVietqrPublicConfig.accountNo || '';

    const accNameEl = document.getElementById('vietqr-account-name');
    if (accNameEl) accNameEl.textContent = currentVietqrPublicConfig.accountName || '';

    const amountEl = document.getElementById('vietqr-amount-text');
    if (amountEl) amountEl.textContent = amountNum.toLocaleString('vi-VN') + ' VNĐ';

    const contentEl = document.getElementById('vietqr-transfer-content');
    if (contentEl) contentEl.textContent = finalContent;

    const pendingBox = document.getElementById('vietqr-pending-status-box');
    const confirmBtn = document.getElementById('btn-confirm-vietqr-payment');
    const isPending = Boolean(currentMyPendingRequest && currentMyPendingRequest.status === 'pending');

    if (pendingBox) pendingBox.classList.toggle('hidden', !isPending);
    if (confirmBtn) {
        confirmBtn.disabled = isPending;
        confirmBtn.innerHTML = isPending
            ? '<span class="material-symbols-outlined">schedule</span><span>Đã Gửi Yêu Cầu — Đang Chờ Xác Nhận Giao Dịch</span>'
            : '<span class="material-symbols-outlined">verified_user</span><span>Tôi Đã Chuyển Khoản — Gửi Yêu Cầu Kích Hoạt VIP</span>';
    }
}

function copyVietqrField(elementId, label) {
    const el = document.getElementById(elementId);
    const text = el ? el.textContent.trim() : '';
    if (!text) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).catch(() => {});
    }
    if (typeof showToastNotification === 'function') {
        showToastNotification(`📋 Đã sao chép ${label}: ${text}`);
    }
}

function copyVietqrRawAmount() {
    const amount = String(getSelectedUpgradeAmount(currentVietqrPublicConfig));
    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(amount).catch(() => {});
    }
    if (typeof showToastNotification === 'function') {
        showToastNotification(`📋 Đã sao chép số tiền: ${Number(amount).toLocaleString('vi-VN')}đ`);
    }
}

let selectedUpgradeTier = 'premium';

function selectUpgradeTier(tier) {
    selectedUpgradeTier = (tier === 'plus') ? 'plus' : 'premium';
    document.querySelectorAll('#vietqr-tiers-grid .vietqr-tier-card').forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-tier') === selectedUpgradeTier);
    });
    renderVietqrCheckoutBox(currentVietqrPublicConfig, getClientDefaultTransferContent(), currentMyPendingRequest);
}

function openPremiumModal() {
    const dlg = document.getElementById('premium-upgrade-modal');
    if (!dlg) return;
    const isPrem = isCurrentUserPremium();
    const isFullPremium = (typeof myRole !== 'undefined' && (myRole === 'admin' || myRole === 'premium'));
    const tierText = document.getElementById('premium-current-tier-text');
    const actionBox = document.getElementById('premium-upgrade-action-box');
    const activeBox = document.getElementById('premium-already-active-box');
    const statusMsg = document.getElementById('premium-status-msg');

    if (statusMsg) statusMsg.classList.add('hidden');
    if (tierText) {
        tierText.textContent = isFullPremium
            ? (myRole === 'admin' ? 'Trạng thái: 👑 Quản trị viên (Toàn quyền)' : 'Trạng thái: 👑 Tài khoản PREMIUM (Bao gồm Plus + Tua video)')
            : (myRole === 'plus' ? 'Trạng thái: ⭐ Tài khoản PLUS (Có thể nâng lên Premium để tua video)' : 'Trạng thái: Tài khoản Member (Chỉ truy cập Trang chủ & Tin nhắn)');
    }
    if (actionBox) actionBox.classList.toggle('hidden', isFullPremium);
    if (activeBox) activeBox.classList.toggle('hidden', !isFullPremium);

    if (!isFullPremium) {
        if (myRole === 'plus') selectUpgradeTier('premium');
        renderVietqrCheckoutBox(currentVietqrPublicConfig, getClientDefaultTransferContent(), currentMyPendingRequest);
        if (typeof socket !== 'undefined' && socket) {
            socket.emit('premium:getPublicConfig', null, (res) => {
                if (res && res.success) {
                    renderVietqrCheckoutBox(res.vietqrConfig, res.transferContent, res.pendingRequest);
                }
            });
        }
    }

    openDialogSafe(dlg);
}

function closePremiumModal() {
    closeDialogSafe(document.getElementById('premium-upgrade-modal'));
}

const localLivePolls = new Map();

function emitLocalChatMessage(payload) {
    if (!payload) return;
    if (payload.id && document.getElementById('msg-' + payload.id)) return;
    try {
        const listeners = (typeof socket !== 'undefined' && socket && typeof socket.listeners === 'function')
            ? socket.listeners('newMessage')
            : [];
        if (listeners && listeners.length > 0) {
            listeners.forEach(fn => fn(payload));
        }
    } catch (err) {
        console.warn('emitLocalChatMessage error:', err);
    }
}

function getLocalCurrentUserMeta() {
    const uid = (typeof currentUserId !== 'undefined' && currentUserId) || localStorage.getItem('musiclive_user_id') || '';
    const rawName = (typeof myUsername !== 'undefined' && myUsername) || localStorage.getItem('musiclive_username') || 'Thành viên';
    const nameColor = (typeof myNameColor !== 'undefined' && myNameColor) || localStorage.getItem('musiclive_name_color') || '#87cefa';
    const avatarUrl = (typeof myAvatarUrl !== 'undefined' && myAvatarUrl) || localStorage.getItem('musiclive_avatar_url') || '';
    const role = (typeof myRole !== 'undefined' && myRole) || 'member';
    return {
        senderId: (typeof socket !== 'undefined' && socket && socket.id) || 'local',
        userId: uid,
        name: role === 'admin' && !String(rawName).includes('😎') ? (rawName + ' 😎') : rawName,
        nameColor,
        avatarUrl,
        role,
        isPremium: isCurrentUserPremium()
    };
}

function submitPremiumBankPaymentRequest() {
    const statusMsg = document.getElementById('premium-status-msg');
    const uid = (typeof currentUserId !== 'undefined' && currentUserId) || localStorage.getItem('musiclive_user_id') || '';
    const uname = ((typeof myUsername !== 'undefined' && myUsername) || localStorage.getItem('musiclive_username') || 'Thành viên').replace(/😎/g, '').trim();

    if (typeof socket === 'undefined' || !socket) return;

    socket.emit('premium:requestPayment', { userId: uid, username: uname, tier: selectedUpgradeTier }, (res) => {
        if (res && res.success) {
            currentMyPendingRequest = res.request;
            renderVietqrCheckoutBox(res.vietqrConfig || currentVietqrPublicConfig, res.request?.transferContent, res.request);
            if (statusMsg) {
                const tierName = selectedUpgradeTier === 'plus' ? 'PLUS' : 'PREMIUM';
                statusMsg.textContent = `✅ Đã gửi xác nhận chuyển khoản gói ${tierName}! Hệ thống / Admin sẽ kiểm tra và kích hoạt ngay.`;
                statusMsg.classList.remove('hidden');
            }
            if (typeof showToastNotification === 'function') {
                showToastNotification('⏳ Đã gửi yêu cầu xác nhận chuyển khoản VietQR tới Admin!');
            }
        }
    });
}

socket.on('premiumStatusUpdated', (data) => {
    if (!data) return;
    const isPrem = Boolean(data.isPremium || data.role === 'admin' || data.role === 'premium' || data.role === 'plus');
    window.myIsPremium = isPrem;
    if (data.role) {
        myRole = data.role;
    } else {
        myRole = isPrem ? 'premium' : 'member';
    }
    const uid = (typeof currentUserId !== 'undefined' && currentUserId) || localStorage.getItem('musiclive_user_id') || '';
    const uname = ((typeof myUsername !== 'undefined' && myUsername) || '').replace(/😎/g, '').trim().toLowerCase();
    try {
        if (isPrem) {
            if (uid) localStorage.setItem('musiclive_premium_' + uid, 'true');
            if (uname) localStorage.setItem('musiclive_premium_' + uname, 'true');
        } else {
            if (uid) localStorage.removeItem('musiclive_premium_' + uid);
            if (uname) localStorage.removeItem('musiclive_premium_' + uname);
        }
        localStorage.setItem('musiclive_user_role', myRole);
    } catch (_) {}

    if (isPrem) {
        currentMyPendingRequest = null;
        if (typeof triggerFloatingReaction === 'function') triggerFloatingReaction('👑');
        if (typeof showToastNotification === 'function') {
            showToastNotification('👑 Chúc mừng! Tài khoản của bạn đã được kích hoạt 2937.ML PREMIUM!');
        }
    } else {
        if (typeof showToastNotification === 'function') {
            showToastNotification('ℹ️ Tài khoản của bạn đã được chuyển về hạng Member.');
        }
    }

    applyPremiumAccessUI();
    const dlg = document.getElementById('premium-upgrade-modal');
    if (dlg && dlg.open) {
        openPremiumModal();
    }
});

socket.on('premiumPaymentRejected', (data) => {
    currentMyPendingRequest = null;
    renderVietqrCheckoutBox(currentVietqrPublicConfig, getClientDefaultTransferContent(), null);
    const statusMsg = document.getElementById('premium-status-msg');
    const reason = (data && data.reason) || 'Chưa nhận được giao dịch chuyển khoản hợp lệ.';
    if (statusMsg) {
        statusMsg.textContent = '❌ Yêu cầu xác nhận chưa được duyệt: ' + reason;
        statusMsg.classList.remove('hidden');
    }
    if (typeof showToastNotification === 'function') {
        showToastNotification('⚠️ Yêu cầu xác nhận chuyển khoản VIP bị từ chối: ' + reason);
    }
});

socket.on('premium:configUpdated', (cfg) => {
    if (cfg && typeof cfg === 'object') {
        currentVietqrPublicConfig = { ...currentVietqrPublicConfig, ...cfg };
        const dlg = document.getElementById('premium-upgrade-modal');
        if (dlg && dlg.open && !isCurrentUserPremium()) {
            renderVietqrCheckoutBox(currentVietqrPublicConfig, getClientDefaultTransferContent(), currentMyPendingRequest);
        }
    }
});

// ============================================================
// BẢNG QUẢN LÝ TÀI KHOẢN PREMIUM & VIETQR DÀNH CHO ADMIN
// ============================================================
let adminPremiumUsersCache = [];
let adminPremiumRequestsCache = [];
let adminUsersRoleFilter = 'all';

function loadPremiumAdminData(showToastOnDone) {
    if (typeof socket === 'undefined' || !socket || myRole !== 'admin') return;
    socket.emit('premium:adminGetData', null, (res) => {
        if (res && res.success) {
            applyAdminPremiumState(res);
            if (showToastOnDone && typeof showToastNotification === 'function') {
                showToastNotification('✅ Đã cập nhật dữ liệu Bảng Quản Lý VIP!');
            }
        }
    });
}

function applyAdminPremiumState(payload) {
    if (!payload) return;
    if (payload.vietqrConfig) {
        currentVietqrPublicConfig = { ...currentVietqrPublicConfig, ...payload.vietqrConfig };
        populateAdminVietqrConfigForm(currentVietqrPublicConfig);
    }
    adminPremiumRequestsCache = Array.isArray(payload.paymentRequests) ? payload.paymentRequests : [];
    adminPremiumUsersCache = Array.isArray(payload.users) ? payload.users : [];

    // Cập nhật thống kê nhanh
    const vipCount = adminPremiumUsersCache.filter(u => u.role === 'premium' || u.role === 'admin' || u.isPremium).length;
    const pendingReqs = adminPremiumRequestsCache.filter(r => r.status === 'pending');
    const priceNum = Math.max(1000, Number(currentVietqrPublicConfig.amount) || 29000);

    const vipStatEl = document.getElementById('admin-stat-vip-count');
    if (vipStatEl) vipStatEl.textContent = String(vipCount);

    const pendingStatEl = document.getElementById('admin-stat-pending-count');
    if (pendingStatEl) pendingStatEl.textContent = String(pendingReqs.length);

    const priceStatEl = document.getElementById('admin-stat-price-display');
    if (priceStatEl) priceStatEl.textContent = priceNum.toLocaleString('vi-VN') + 'đ';

    const pillEl = document.getElementById('admin-pending-pill-count');
    if (pillEl) pillEl.textContent = `${pendingReqs.length} chờ duyệt`;

    const sbBadge = document.getElementById('sidebar-premium-pending-badge');
    if (sbBadge) {
        sbBadge.textContent = String(pendingReqs.length);
        sbBadge.classList.toggle('hidden', pendingReqs.length === 0);
    }

    renderAdminPendingRequestsList(pendingReqs);
    renderAdminPremiumUsersTable();
}

function populateAdminVietqrConfigForm(cfg) {
    const bankSel = document.getElementById('admin-vietqr-bank-id');
    const accNoInput = document.getElementById('admin-vietqr-account-no');
    const accNameInput = document.getElementById('admin-vietqr-account-name');
    const plusAmountInput = document.getElementById('admin-vietqr-plus-amount');
    const amountInput = document.getElementById('admin-vietqr-amount');
    const prefixInput = document.getElementById('admin-vietqr-prefix');
    const tplSel = document.getElementById('admin-vietqr-template');

    // Chỉ gán giá trị nếu người dùng không đang gõ trực tiếp trong ô đó
    if (bankSel && document.activeElement !== bankSel) bankSel.value = cfg.bankId || 'MB';
    if (accNoInput && document.activeElement !== accNoInput) accNoInput.value = cfg.accountNo || '';
    if (accNameInput && document.activeElement !== accNameInput) accNameInput.value = cfg.accountName || '';
    if (plusAmountInput && document.activeElement !== plusAmountInput) plusAmountInput.value = cfg.plusAmount || 19000;
    if (amountInput && document.activeElement !== amountInput) amountInput.value = cfg.amount || 29000;
    if (prefixInput && document.activeElement !== prefixInput) prefixInput.value = cfg.transferPrefix || 'VIP2937';
    if (tplSel && document.activeElement !== tplSel) tplSel.value = cfg.template || 'compact2';

    previewAdminVietqrConfig();
}

function previewAdminVietqrConfig() {
    const bankSel = document.getElementById('admin-vietqr-bank-id');
    const accNoInput = document.getElementById('admin-vietqr-account-no');
    const accNameInput = document.getElementById('admin-vietqr-account-name');
    const plusAmountInput = document.getElementById('admin-vietqr-plus-amount');
    const amountInput = document.getElementById('admin-vietqr-amount');
    const prefixInput = document.getElementById('admin-vietqr-prefix');
    const tplSel = document.getElementById('admin-vietqr-template');

    const bankId = bankSel ? bankSel.value : 'MB';
    const accountNo = accNoInput ? accNoInput.value.trim() : '0987654321';
    const accountName = accNameInput ? accNameInput.value.trim().toUpperCase() : 'CHU TRAM NHAC 2937 ML';
    const plusAmount = Math.max(1000, Number(plusAmountInput ? plusAmountInput.value : 19000) || 19000);
    const amount = Math.max(1000, Number(amountInput ? amountInput.value : 29000) || 29000);
    const prefix = (prefixInput ? prefixInput.value.trim().toUpperCase() : 'VIP2937') || 'VIP2937';
    const template = tplSel ? tplSel.value : 'compact2';

    const previewImg = document.getElementById('admin-vietqr-preview-img');
    const previewCap = document.getElementById('admin-vietqr-preview-caption');
    const qrUrl = buildClientVietqrUrl({ bankId, accountNo, accountName, amount, template }, `${prefix} TEN_THANH_VIEN`, amount);

    if (previewImg) previewImg.src = qrUrl;
    if (previewCap) previewCap.textContent = `${bankId} • ${accountNo || 'Chưa nhập STK'} • Plus ${plusAmount.toLocaleString('vi-VN')}đ / Premium ${amount.toLocaleString('vi-VN')}đ`;
}

function saveAdminVietqrConfig() {
    if (typeof socket === 'undefined' || !socket || myRole !== 'admin') return;
    const bankSel = document.getElementById('admin-vietqr-bank-id');
    const selectedOpt = bankSel && bankSel.options[bankSel.selectedIndex];
    const bankId = bankSel ? bankSel.value : 'MB';
    const bankName = (selectedOpt && selectedOpt.getAttribute('data-name')) || bankId;
    const accountNo = document.getElementById('admin-vietqr-account-no')?.value.trim() || '';
    const accountName = document.getElementById('admin-vietqr-account-name')?.value.trim().toUpperCase() || '';
    const plusAmount = Math.max(1000, Number(document.getElementById('admin-vietqr-plus-amount')?.value) || 19000);
    const amount = Math.max(1000, Number(document.getElementById('admin-vietqr-amount')?.value) || 29000);
    const transferPrefix = document.getElementById('admin-vietqr-prefix')?.value.trim().toUpperCase() || 'VIP2937';
    const template = document.getElementById('admin-vietqr-template')?.value || 'compact2';

    socket.emit('premium:adminSaveConfig', {
        bankId,
        bankName,
        accountNo,
        accountName,
        plusAmount,
        amount,
        transferPrefix,
        template
    }, (res) => {
        if (res && res.success) {
            if (typeof showToastNotification === 'function') {
                showToastNotification('💾 Đã lưu cấu hình tài khoản ngân hàng VietQR thành công!');
            }
        }
    });
}

function renderAdminPendingRequestsList(pendingReqs) {
    const container = document.getElementById('admin-premium-requests-list');
    if (!container) return;

    if (!Array.isArray(pendingReqs) || pendingReqs.length === 0) {
        container.innerHTML = '<div class="admin-empty-placeholder">Hiện không có yêu cầu thanh toán nào đang chờ duyệt.</div>';
        return;
    }

    container.innerHTML = pendingReqs.map(req => {
        const timeStr = req.createdAt ? new Date(req.createdAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '';
        const amountStr = Number(req.amount || 29000).toLocaleString('vi-VN') + 'đ';
        return `
            <div class="admin-req-item">
                <div class="admin-req-info">
                    <div class="admin-req-user">
                        <span class="material-symbols-outlined">person</span>
                        <strong>${escapeHtml(req.username || 'Thành viên')}</strong>
                        <span class="admin-req-time">Lúc ${escapeHtml(timeStr)}</span>
                    </div>
                    <div class="admin-req-details">
                        <span>Số tiền: <strong class="req-amount">${escapeHtml(amountStr)}</strong></span>
                        <span>•</span>
                        <span>Nội dung CK: <code class="req-code">${escapeHtml(req.transferContent || '')}</code></span>
                    </div>
                </div>
                <div class="admin-req-actions">
                    <button type="button" class="admin-btn-approve" onclick="approvePremiumRequest('${escapeHtml(req.id)}')">
                        <span class="material-symbols-outlined">check_circle</span>
                        <span>Duyệt Lên VIP</span>
                    </button>
                    <button type="button" class="admin-btn-reject" onclick="rejectPremiumRequest('${escapeHtml(req.id)}')">
                        <span class="material-symbols-outlined">cancel</span>
                        <span>Từ Chối</span>
                    </button>
                </div>
            </div>
        `;
    }).join('');
}

function approvePremiumRequest(requestId) {
    if (!requestId || typeof socket === 'undefined' || !socket) return;
    socket.emit('premium:adminApproveRequest', { requestId }, (res) => {
        if (res && res.success && typeof showToastNotification === 'function') {
            showToastNotification(`👑 Đã duyệt nâng cấp VIP cho [${res.request?.username || 'Thành viên'}]!`);
        }
    });
}

function rejectPremiumRequest(requestId) {
    if (!requestId || typeof socket === 'undefined' || !socket) return;
    socket.emit('premium:adminRejectRequest', {
        requestId,
        reason: 'Admin chưa tìm thấy giao dịch chuyển khoản tương ứng. Vui lòng kiểm tra lại nội dung chuyển khoản!'
    }, (res) => {
        if (res && res.success && typeof showToastNotification === 'function') {
            showToastNotification(`❌ Đã từ chối yêu cầu của [${res.request?.username || 'Thành viên'}].`);
        }
    });
}

function setAdminUsersRoleFilter(filter) {
    adminUsersRoleFilter = filter || 'all';
    document.querySelectorAll('#admin-users-filter-pills .ded-theme-pill').forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-role-filter') === adminUsersRoleFilter);
    });
    renderAdminPremiumUsersTable();
}

function renderAdminPremiumUsersTable() {
    const tbody = document.getElementById('admin-premium-users-tbody');
    if (!tbody) return;

    const searchQ = (document.getElementById('admin-users-search-input')?.value || '').trim().toLowerCase();
    const filtered = adminPremiumUsersCache.filter(u => {
        if (adminUsersRoleFilter === 'plus' && u.role !== 'plus') return false;
        if (adminUsersRoleFilter === 'premium' && u.role !== 'premium') return false;
        if (adminUsersRoleFilter === 'member' && u.role !== 'member') return false;
        if (adminUsersRoleFilter === 'admin' && u.role !== 'admin') return false;
        if (adminUsersRoleFilter === 'online' && !u.online) return false;
        if (searchQ) {
            const hay = `${u.username || ''} ${u.displayName || ''} ${u.email || ''} ${u.note || ''} ${u.userId || ''}`.toLowerCase();
            if (!hay.includes(searchQ)) return false;
        }
        return true;
    });

    if (filtered.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" style="text-align: center; padding: 28px; color: var(--text-muted);">Không tìm thấy tài khoản nào khớp bộ lọc.</td></tr>`;
        return;
    }

    tbody.innerHTML = filtered.map(u => {
        const safeName = escapeHtml(u.username || u.displayName || 'Thành viên');
        const safeEmailOrId = escapeHtml(u.email || (u.userId ? ('ID: ' + String(u.userId).slice(0, 12) + '...') : 'Khách / Phòng Live'));
        const safeNote = escapeHtml(u.note || (u.role === 'admin' ? 'Mặc định Admin sở hữu đặc quyền VIP' : '—'));
        const initial = (u.username || 'U').charAt(0).toUpperCase();

        let roleBadgeHtml = '';
        if (u.role === 'admin') {
            roleBadgeHtml = `<span class="role-pill role-admin"><span class="material-symbols-outlined">shield_person</span> Admin (VIP)</span>`;
        } else if (u.role === 'premium') {
            roleBadgeHtml = `<span class="role-pill role-premium"><span class="material-symbols-outlined">workspace_premium</span> Premium</span>`;
        } else if (u.role === 'plus') {
            roleBadgeHtml = `<span class="role-pill role-plus"><span class="material-symbols-outlined">star</span> Plus</span>`;
        } else {
            roleBadgeHtml = `<span class="role-pill role-member"><span class="material-symbols-outlined">person</span> Member</span>`;
        }

        const onlineHtml = u.online
            ? `<span class="online-status-chip online"><span class="dot"></span> Đang online</span>`
            : `<span class="online-status-chip offline"><span class="dot"></span> Ngoại tuyến</span>`;

        const jsSafeUid = (u.userId || '').replace(/'/g, "\\'");
        const jsSafeUname = (u.username || '').replace(/'/g, "\\'");

        let actionBtnHtml = '';
        if (u.role === 'admin') {
            actionBtnHtml = `<span class="admin-immutable-tag">Mặc định Vĩnh viễn</span>`;
        } else {
            actionBtnHtml = `<div style="display:flex; gap:5px; align-items:center; flex-wrap:nowrap;">`;
            if (u.role !== 'plus') {
                actionBtnHtml += `
                    <button type="button" class="admin-table-btn grant" onclick="toggleUserPremiumRole('${jsSafeUid}', '${jsSafeUname}', 'plus')" title="Cấp gói Plus">
                        <span>+ Plus</span>
                    </button>
                `;
            }
            if (u.role !== 'premium') {
                actionBtnHtml += `
                    <button type="button" class="admin-table-btn grant" onclick="toggleUserPremiumRole('${jsSafeUid}', '${jsSafeUname}', 'premium')" title="Cấp gói Premium (Tua video)">
                        <span class="material-symbols-outlined">workspace_premium</span>
                        <span>Premium</span>
                    </button>
                `;
            }
            if (u.role === 'plus' || u.role === 'premium') {
                actionBtnHtml += `
                    <button type="button" class="admin-table-btn revoke" onclick="toggleUserPremiumRole('${jsSafeUid}', '${jsSafeUname}', 'member')" title="Thu hồi về Member">
                        <span class="material-symbols-outlined">person_remove</span>
                        <span>Thu hồi</span>
                    </button>
                `;
            }
            actionBtnHtml += `</div>`;
        }

        return `
            <tr>
                <th scope="row">
                    <div class="table-user-cell">
                        <div class="table-user-avatar" style="background: ${escapeHtml(u.nameColor || '#87cefa')}">${escapeHtml(initial)}</div>
                        <div>
                            <div class="table-user-name">${safeName}</div>
                        </div>
                    </div>
                </th>
                <td>${safeEmailOrId}</td>
                <td>${roleBadgeHtml}</td>
                <td>${onlineHtml}</td>
                <td class="table-note-cell">${safeNote}</td>
                <td>${actionBtnHtml}</td>
            </tr>
        `;
    }).join('');
}

function toggleUserPremiumRole(userId, username, targetRoleOrBool) {
    if (typeof socket === 'undefined' || !socket || myRole !== 'admin') return;
    const role = (targetRoleOrBool === 'plus' || targetRoleOrBool === 'premium' || targetRoleOrBool === 'member')
        ? targetRoleOrBool
        : (targetRoleOrBool ? 'premium' : 'member');
    const noteMap = {
        plus: 'Cấp gói Plus trực tiếp từ Bảng Admin',
        premium: 'Cấp gói Premium trực tiếp từ Bảng Admin',
        member: 'Thu hồi về Member bởi Admin'
    };
    socket.emit('premium:adminSetUserStatus', {
        userId,
        username,
        role,
        isPremium: role === 'plus' || role === 'premium',
        note: noteMap[role]
    }, (res) => {
        if (res && res.success && typeof showToastNotification === 'function') {
            showToastNotification(
                role === 'premium'
                    ? `👑 Đã nâng cấp [${username}] lên gói PREMIUM!`
                    : (role === 'plus'
                        ? `⭐ Đã nâng cấp [${username}] lên gói PLUS!`
                        : `ℹ️ Đã chuyển [${username}] về tài khoản Member.`)
            );
        }
    });
}

function manualGrantPremiumByInput() {
    if (typeof socket === 'undefined' || !socket || myRole !== 'admin') return;
    const userInput = document.getElementById('admin-manual-user-input');
    const roleSelect = document.getElementById('admin-manual-role-select');
    const noteInput = document.getElementById('admin-manual-note-input');
    const rawVal = userInput ? userInput.value.trim() : '';
    const selectedRole = (roleSelect && roleSelect.value === 'plus') ? 'plus' : 'premium';
    const noteVal = noteInput ? noteInput.value.trim() : '';
    if (!rawVal) return;

    const isEmail = rawVal.includes('@');
    socket.emit('premium:adminSetUserStatus', {
        username: isEmail ? '' : rawVal,
        email: isEmail ? rawVal : '',
        role: selectedRole,
        isPremium: true,
        note: noteVal || `Cấp gói ${selectedRole.toUpperCase()} thủ công bởi Admin`
    }, (res) => {
        if (res && res.success) {
            if (userInput) userInput.value = '';
            if (noteInput) noteInput.value = '';
            if (typeof showToastNotification === 'function') {
                showToastNotification(`👑 Đã cấp quyền PREMIUM cho [${res.record?.username || rawVal}]!`);
            }
        } else if (res && res.message && typeof showToastNotification === 'function') {
            showToastNotification('⚠️ ' + res.message);
        }
    });
}

socket.on('premium:adminStateUpdated', (payload) => {
    if (myRole === 'admin') {
        applyAdminPremiumState(payload);
    }
});

socket.on('premium:newPaymentRequest', (reqObj) => {
    if (myRole === 'admin' && reqObj) {
        if (typeof showToastNotification === 'function') {
            showToastNotification(`💳 [${reqObj.username}] vừa gửi yêu cầu duyệt chuyển khoản VIP (${Number(reqObj.amount || 29000).toLocaleString('vi-VN')}đ)!`);
        }
    }
});

// ============================================================
// 2. LIVE DEDICATION / SUPERCHAT ÂM NHẠC
// ============================================================
function openDedicationModal() {
    const dlg = document.getElementById('dedication-modal');
    if (!dlg) return;
    openDialogSafe(dlg);
    const input = document.getElementById('dedication-text-input');
    if (input) setTimeout(() => input.focus(), 60);
}

function closeDedicationModal() {
    closeDialogSafe(document.getElementById('dedication-modal'));
}

function selectDedicationTheme(theme) {
    selectedDedicationTheme = theme;
    document.querySelectorAll('#dedication-theme-pills .ded-theme-pill').forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-theme') === theme);
    });
}

function displayLiveDedicationBanner(data) {
    if (!data || !data.text) return;
    const banner = document.getElementById('live-dedication-banner');
    const senderEl = document.getElementById('live-ded-sender');
    const bodyEl = document.getElementById('live-ded-body');
    const songEl = document.getElementById('live-ded-song');
    const iconEl = document.getElementById('live-ded-icon');
    const fillEl = document.getElementById('live-ded-progress-fill');

    const themeIcons = { ice: '❄️', star: '✨', fire: '🔥', sakura: '🌸' };
    if (banner) {
        banner.className = 'live-dedication-banner theme-' + (data.theme || 'ice');
        if (iconEl) iconEl.textContent = themeIcons[data.theme] || '💌';
        if (senderEl) {
            senderEl.textContent = (data.name || 'Thành viên').replace(/😎/g, '').trim();
            senderEl.style.color = data.nameColor || '#87cefa';
        }
        if (bodyEl) bodyEl.textContent = '“' + data.text + '”';
        if (songEl) {
            songEl.textContent = data.songTitle ? ('🎵 Đang phát: ' + data.songTitle) : '';
            songEl.style.display = data.songTitle ? 'block' : 'none';
        }
        if (fillEl) {
            fillEl.style.transition = 'none';
            fillEl.style.width = '100%';
            void fillEl.offsetWidth;
            fillEl.style.transition = 'width 15s linear';
            fillEl.style.width = '0%';
        }
    }

    if (typeof spawnFloatingReaction === 'function') {
        spawnFloatingReaction(themeIcons[data.theme] || '💙');
    }

    if (liveDedicationTimer) clearTimeout(liveDedicationTimer);
    liveDedicationTimer = setTimeout(() => {
        closeLiveDedicationBanner();
    }, 15000);
}

function submitLiveDedication() {
    const input = document.getElementById('dedication-text-input');
    const attachSong = document.getElementById('dedication-attach-song');
    const text = input ? input.value.trim() : '';
    if (!text) return;

    const currentSong = (document.getElementById('welcome-title')?.textContent || '').trim();
    const songTitle = (attachSong && attachSong.checked) ? currentSong : '';
    const msgId = 'ded-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7);
    const meta = getLocalCurrentUserMeta();

    const dedicationPayload = {
        id: msgId,
        ...meta,
        text,
        theme: selectedDedicationTheme,
        songTitle,
        type: 'dedication',
        createdAt: Date.now()
    };

    if (input) input.value = '';
    closeDedicationModal();

    // Hiển thị ngay lập tức trên sân khấu & trong khung chat (chống trùng bằng msgId)
    displayLiveDedicationBanner(dedicationPayload);
    emitLocalChatMessage(dedicationPayload);

    if (typeof socket !== 'undefined' && socket) {
        socket.emit('sendDedication', {
            id: msgId,
            text,
            theme: selectedDedicationTheme,
            songTitle
        });
    }
}

function closeLiveDedicationBanner() {
    const banner = document.getElementById('live-dedication-banner');
    if (banner) banner.classList.add('hidden');
    if (liveDedicationTimer) {
        clearTimeout(liveDedicationTimer);
        liveDedicationTimer = null;
    }
}

socket.on('liveDedication', (data) => {
    displayLiveDedicationBanner(data);
});

// ============================================================
// 3. THĂM DÒ Ý KIẾN TRỰC TIẾP TRONG CHAT (LIVE POLL)
// ============================================================
function openPollModal() {
    const dlg = document.getElementById('poll-modal');
    if (!dlg) return;
    openDialogSafe(dlg);
    const qInput = document.getElementById('poll-question-input');
    if (qInput) setTimeout(() => qInput.focus(), 60);
}

function closePollModal() {
    closeDialogSafe(document.getElementById('poll-modal'));
}

function addPollOptionInput() {
    const container = document.getElementById('poll-options-container');
    const addBtn = document.getElementById('btn-add-poll-opt');
    if (!container) return;
    const count = container.querySelectorAll('.poll-opt-input').length;
    if (count >= 4) return;
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'modern-dialog-input poll-opt-input';
    input.maxLength = 70;
    input.placeholder = `Phương án ${count + 1} (không bắt buộc)`;
    container.appendChild(input);
    if (count + 1 >= 4 && addBtn) addBtn.classList.add('hidden');
}

function computeLocalPublicPollState(pollObj) {
    const totalVotes = pollObj.options.reduce((sum, opt) => sum + opt.voters.size, 0);
    return {
        id: pollObj.id,
        question: pollObj.question,
        authorName: pollObj.authorName,
        authorColor: pollObj.authorColor,
        createdAt: pollObj.createdAt,
        totalVotes,
        options: pollObj.options.map((opt, idx) => ({
            index: idx,
            text: opt.text,
            count: opt.voters.size,
            percent: totalVotes > 0 ? Math.round((opt.voters.size / totalVotes) * 100) : 0,
            voterIds: Array.from(opt.voters)
        }))
    };
}

function submitLivePoll() {
    const qInput = document.getElementById('poll-question-input');
    const optInputs = document.querySelectorAll('#poll-options-container .poll-opt-input');
    const question = qInput ? qInput.value.trim() : '';
    const options = Array.from(optInputs).map(el => el.value.trim()).filter(Boolean);

    if (!question || options.length < 2) {
        if (typeof showToastNotification === 'function') {
            showToastNotification('⚠️ Vui lòng nhập câu hỏi và ít nhất 2 phương án trả lời!');
        }
        return;
    }

    const pollId = 'poll-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7);
    const meta = getLocalCurrentUserMeta();
    const localPollObj = {
        id: pollId,
        question,
        authorName: meta.name,
        authorColor: meta.nameColor,
        createdAt: Date.now(),
        options: options.map(text => ({ text, voters: new Set() }))
    };
    localLivePolls.set(pollId, localPollObj);
    const publicPoll = computeLocalPublicPollState(localPollObj);

    if (qInput) qInput.value = '';
    optInputs.forEach(el => { el.value = ''; });
    closePollModal();

    emitLocalChatMessage({
        id: pollId,
        ...meta,
        text: `📊 Bình chọn: ${question}`,
        type: 'poll',
        pollData: publicPoll
    });

    if (typeof socket !== 'undefined' && socket) {
        socket.emit('createPoll', { id: pollId, question, options });
    }
}

function buildPollCardHtml(poll) {
    if (!poll || !Array.isArray(poll.options)) return '';
    // Đồng bộ vào bộ nhớ local để bấm vote luôn phản hồi tức thì
    if (poll.id && !localLivePolls.has(poll.id)) {
        localLivePolls.set(poll.id, {
            id: poll.id,
            question: poll.question,
            authorName: poll.authorName || 'Thành viên',
            authorColor: poll.authorColor || '#87cefa',
            createdAt: poll.createdAt || Date.now(),
            options: poll.options.map(o => ({
                text: o.text,
                voters: new Set(Array.isArray(o.voterIds) ? o.voterIds : [])
            }))
        });
    }
    const myVoterKey = String((typeof currentUserId !== 'undefined' && currentUserId) || localStorage.getItem('musiclive_user_id') || (typeof socket !== 'undefined' && socket && socket.id) || 'local');
    const optionsHtml = poll.options.map((opt) => {
        const isVoted = Array.isArray(opt.voterIds) && opt.voterIds.includes(myVoterKey);
        const pct = Number(opt.percent) || 0;
        const cnt = Number(opt.count) || 0;
        return `
            <button type="button" class="chat-poll-opt-btn ${isVoted ? 'voted' : ''}" onclick="voteLivePoll('${escapeHtml(poll.id)}', ${opt.index})">
                <span class="chat-poll-opt-fill" style="width: ${pct}%;"></span>
                <span class="chat-poll-opt-label">${escapeHtml(opt.text)}</span>
                <span class="chat-poll-opt-stat">${cnt} phiếu • ${pct}%</span>
            </button>
        `;
    }).join('');

    return `
        <div class="chat-poll-card" id="poll-card-${escapeHtml(poll.id)}">
            <div class="chat-poll-header">
                <span class="chat-poll-badge">📊 BÌNH CHỌN TRỰC TIẾP</span>
                <span class="chat-poll-total">${Number(poll.totalVotes) || 0} lượt bình chọn</span>
            </div>
            <div class="chat-poll-question">${escapeHtml(poll.question)}</div>
            <div class="chat-poll-options">${optionsHtml}</div>
        </div>
    `;
}

function applyPollUpdateToDOM(poll) {
    if (!poll || !poll.id) return;
    if (localLivePolls.has(poll.id) && Array.isArray(poll.options)) {
        const localObj = localLivePolls.get(poll.id);
        localObj.options = poll.options.map(o => ({
            text: o.text,
            voters: new Set(Array.isArray(o.voterIds) ? o.voterIds : [])
        }));
    }
    const cardEl = document.getElementById('poll-card-' + poll.id);
    if (cardEl && cardEl.parentElement) {
        const temp = document.createElement('div');
        temp.innerHTML = buildPollCardHtml(poll);
        const newCard = temp.firstElementChild;
        if (newCard) cardEl.replaceWith(newCard);
    }
}

function voteLivePoll(pollId, optionIndex) {
    if (!pollId) return;
    const idx = Number(optionIndex);
    // Cập nhật tức thì trên giao diện người bấm
    if (localLivePolls.has(pollId)) {
        const pollObj = localLivePolls.get(pollId);
        if (Number.isInteger(idx) && idx >= 0 && idx < pollObj.options.length) {
            const voterKey = String((typeof currentUserId !== 'undefined' && currentUserId) || localStorage.getItem('musiclive_user_id') || (typeof socket !== 'undefined' && socket && socket.id) || 'local');
            const alreadyInTarget = pollObj.options[idx].voters.has(voterKey);
            pollObj.options.forEach(opt => opt.voters.delete(voterKey));
            if (!alreadyInTarget) {
                pollObj.options[idx].voters.add(voterKey);
            }
            applyPollUpdateToDOM(computeLocalPublicPollState(pollObj));
        }
    }
    if (typeof socket !== 'undefined' && socket) {
        socket.emit('votePoll', { pollId, optionIndex: idx });
    }
}

socket.on('pollUpdated', (poll) => {
    applyPollUpdateToDOM(poll);
});

// ============================================================
// 4. CHIA SẺ KHOẢNH KHẮC / THẺ BÀI HÁT (SHAREABLE SONG CARD)
// ============================================================
function getCurrentSongLyricLines() {
    if (typeof parsedLyrics !== 'undefined' && Array.isArray(parsedLyrics) && parsedLyrics.length > 0) {
        return parsedLyrics.map(l => (l && l.text ? String(l.text).trim() : '')).filter(Boolean);
    }
    const lineEls = document.querySelectorAll('#lyric-content .lyric-line');
    if (lineEls && lineEls.length > 0) {
        return Array.from(lineEls).map(el => (el.textContent || '').trim()).filter(Boolean);
    }
    if (typeof lrcSearchResults !== 'undefined' && Array.isArray(lrcSearchResults) && typeof currentLrcIndex === 'number') {
        const curItem = lrcSearchResults[currentLrcIndex];
        if (curItem && curItem.plainLyrics) {
            return String(curItem.plainLyrics).split(/\r?\n/).map(s => s.trim()).filter(Boolean);
        }
    }
    const lyricBox = document.getElementById('lyric-content');
    if (lyricBox && !lyricBox.querySelector('.lyric-loading')) {
        const raw = (lyricBox.innerText || '').trim();
        if (raw && !raw.includes('Không có dữ liệu lời bài hát') && !raw.includes('Đang tìm lời bài hát')) {
            return raw.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
        }
    }
    return [];
}

let selectedSongCardLyricIndices = new Set();

function renderSongCardLyricPicker() {
    const listEl = document.getElementById('song-card-lyric-list');
    if (!listEl) return;

    const lines = getCurrentSongLyricLines();
    const quoteInput = document.getElementById('song-card-quote-input');
    const currentQuoteLines = (quoteInput ? quoteInput.value : '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    const activeLyricText = (document.querySelector('#lyric-content .lyric-line.active')?.textContent || '').trim();

    if (lines.length === 0) {
        selectedSongCardLyricIndices.clear();
        updateSongCardClearBtn();
        listEl.innerHTML = '<div class="song-card-lyric-empty">Bài hát hiện tại chưa có lời — bạn có thể tự nhập cảm nhận ở ô phía trên.</div>';
        return;
    }

    // Sync selection state if not yet set from current quote
    if (selectedSongCardLyricIndices.size === 0 && currentQuoteLines.length > 0) {
        lines.forEach((line, idx) => {
            if (currentQuoteLines.includes(line)) {
                selectedSongCardLyricIndices.add(idx);
            }
        });
    } else if (selectedSongCardLyricIndices.size === 0 && activeLyricText) {
        const idx = lines.indexOf(activeLyricText);
        if (idx !== -1) selectedSongCardLyricIndices.add(idx);
    }

    updateSongCardClearBtn();

    listEl.innerHTML = lines.map((line, idx) => {
        const isActive = selectedSongCardLyricIndices.has(idx);
        return `<button type="button" class="song-card-lyric-chip ${isActive ? 'active' : ''}" data-lyric-idx="${idx}" onclick="selectSongCardLyricLine(${idx})">${escapeHtml(line)}</button>`;
    }).join('');

    const activeChip = listEl.querySelector('.song-card-lyric-chip.active');
    if (activeChip && typeof activeChip.scrollIntoView === 'function') {
        activeChip.scrollIntoView({ block: 'nearest' });
    }
}

function updateSongCardClearBtn() {
    const clearBtn = document.getElementById('song-card-lyric-clear-btn');
    if (!clearBtn) return;
    if (selectedSongCardLyricIndices.size > 0) {
        clearBtn.classList.remove('hidden');
        clearBtn.textContent = `Bỏ chọn (${selectedSongCardLyricIndices.size})`;
    } else {
        clearBtn.classList.add('hidden');
    }
}

function selectSongCardLyricLine(idx) {
    const lines = getCurrentSongLyricLines();
    if (!lines[idx]) return;

    if (selectedSongCardLyricIndices.has(idx)) {
        selectedSongCardLyricIndices.delete(idx);
    } else {
        selectedSongCardLyricIndices.add(idx);
    }

    const sortedIndices = Array.from(selectedSongCardLyricIndices).sort((a, b) => a - b);
    const combined = sortedIndices.map(i => lines[i]).filter(Boolean).join('\n');

    const quoteInput = document.getElementById('song-card-quote-input');
    if (quoteInput) {
        quoteInput.value = combined.slice(0, 360);
    }

    const listEl = document.getElementById('song-card-lyric-list');
    if (listEl) {
        listEl.querySelectorAll('.song-card-lyric-chip').forEach((btn, i) => {
            btn.classList.toggle('active', selectedSongCardLyricIndices.has(i));
        });
    }
    updateSongCardClearBtn();
    renderSongCardCanvas();
}

function clearSongCardLyricSelection() {
    selectedSongCardLyricIndices.clear();
    const quoteInput = document.getElementById('song-card-quote-input');
    if (quoteInput) quoteInput.value = '';
    const listEl = document.getElementById('song-card-lyric-list');
    if (listEl) {
        listEl.querySelectorAll('.song-card-lyric-chip').forEach(btn => btn.classList.remove('active'));
    }
    updateSongCardClearBtn();
    renderSongCardCanvas();
}

function onSongCardQuoteManualInput() {
    const lines = getCurrentSongLyricLines();
    const quoteInput = document.getElementById('song-card-quote-input');
    const typedLines = (quoteInput ? quoteInput.value : '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    selectedSongCardLyricIndices.clear();
    lines.forEach((line, idx) => {
        if (typedLines.includes(line)) selectedSongCardLyricIndices.add(idx);
    });
    const listEl = document.getElementById('song-card-lyric-list');
    if (listEl) {
        listEl.querySelectorAll('.song-card-lyric-chip').forEach((btn, i) => {
            btn.classList.toggle('active', selectedSongCardLyricIndices.has(i));
        });
    }
    updateSongCardClearBtn();
    renderSongCardCanvas();
}

function openSongCardModal() {
    const dlg = document.getElementById('song-card-modal');
    if (!dlg) return;

    const quoteInput = document.getElementById('song-card-quote-input');
    const activeLyricEl = document.querySelector('#lyric-content .lyric-line.active');
    if (quoteInput && !quoteInput.value.trim()) {
        if (activeLyricEl && activeLyricEl.textContent.trim()) {
            quoteInput.value = activeLyricEl.textContent.trim();
        } else {
            quoteInput.value = 'Âm nhạc kết nối mọi khoảnh khắc tại 2937.ML Live ✨';
        }
    }

    renderSongCardLyricPicker();
    openDialogSafe(dlg);

    // Tải trước ảnh bìa bài hát qua proxy cùng tên miền để không bị lỗi CORS khi xuất ảnh PNG từ Canvas
    const vid = window.currentVideoId || '';
    if (vid && vid !== cachedSongCoverVid) {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
            cachedSongCoverImg = img;
            cachedSongCoverVid = vid;
            renderSongCardCanvas();
        };
        img.onerror = () => {
            cachedSongCoverImg = null;
            renderSongCardCanvas();
        };
        img.src = `/api/avatar-proxy?url=${encodeURIComponent('https://img.youtube.com/vi/' + vid + '/hqdefault.jpg')}`;
    }
    renderSongCardCanvas();
}

function closeSongCardModal() {
    closeDialogSafe(document.getElementById('song-card-modal'));
}

function selectSongCardTheme(theme) {
    selectedSongCardTheme = theme;
    document.querySelectorAll('#song-card-theme-pills .ded-theme-pill').forEach(btn => {
        btn.classList.toggle('active', btn.getAttribute('data-card-theme') === theme);
    });
    renderSongCardCanvas();
}

function wrapCanvasText(ctx, text, maxWidth, maxLines) {
    const words = String(text || '').split(/\s+/);
    const lines = [];
    let currentLine = words[0] || '';
    for (let i = 1; i < words.length; i++) {
        const testLine = currentLine + ' ' + words[i];
        if (ctx.measureText(testLine).width <= maxWidth) {
            currentLine = testLine;
        } else {
            lines.push(currentLine);
            currentLine = words[i];
            if (lines.length >= maxLines - 1) break;
        }
    }
    lines.push(currentLine);
    return lines.slice(0, maxLines);
}

function renderSongCardCanvas() {
    const canvas = document.getElementById('song-card-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.width;
    const H = canvas.height;

    const songTitle = (document.getElementById('welcome-title')?.textContent || '2937.ML Trạm Nhạc Trực Tuyến').trim();
    const quoteText = (document.getElementById('song-card-quote-input')?.value || 'Âm nhạc kết nối mọi khoảnh khắc tại 2937.ML Live ✨').trim();
    const listenerName = ((typeof myUsername !== 'undefined' && myUsername) || 'Thành viên').replace(/😎/g, '').trim();

    // 1. Vẽ nền theo chủ đề
    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    if (selectedSongCardTheme === 'vinyl') {
        bgGrad.addColorStop(0, '#090d14');
        bgGrad.addColorStop(0.5, '#131d2b');
        bgGrad.addColorStop(1, '#06090e');
    } else if (selectedSongCardTheme === 'aurora') {
        bgGrad.addColorStop(0, '#071929');
        bgGrad.addColorStop(0.5, '#13314c');
        bgGrad.addColorStop(1, '#08121e');
    } else {
        bgGrad.addColorStop(0, '#07111c');
        bgGrad.addColorStop(0.55, '#0f2236');
        bgGrad.addColorStop(1, '#050910');
    }
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Vầng sáng Light Blue trang trí
    const glow = ctx.createRadialGradient(W * 0.5, 220, 20, W * 0.5, 220, 340);
    glow.addColorStop(0, 'rgba(135, 206, 250, 0.28)');
    glow.addColorStop(1, 'rgba(135, 206, 250, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    // Khung thẻ kính mờ bên trong
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.strokeStyle = 'rgba(176, 224, 250, 0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(40, 40, W - 80, H - 80, 32);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // 2. Vẽ bìa bài hát (hoặc đĩa than Vinyl)
    const artY = 92;
    const artW = 480;
    const artH = 270;
    const artX = (W - artW) / 2;

    ctx.save();
    if (selectedSongCardTheme === 'vinyl') {
        // Vẽ đĩa than tròn ở giữa
        const cx = W / 2;
        const cy = artY + artH / 2;
        const r = 132;
        ctx.beginPath();
        ctx.arc(cx, cy, r + 8, 0, Math.PI * 2);
        ctx.fillStyle = '#05080c';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(135, 206, 250, 0.45)';
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(cx, cy, r - 24, 0, Math.PI * 2);
        ctx.clip();
        if (cachedSongCoverImg) {
            ctx.drawImage(cachedSongCoverImg, cx - r, cy - r, r * 2, r * 2);
        } else {
            ctx.fillStyle = '#182838';
            ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
        }
        ctx.restore();
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, 22, 0, Math.PI * 2);
        ctx.fillStyle = '#07111c';
        ctx.fill();
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#87cefa';
        ctx.stroke();
    } else {
        ctx.beginPath();
        ctx.roundRect(artX, artY, artW, artH, 22);
        ctx.clip();
        if (cachedSongCoverImg) {
            ctx.drawImage(cachedSongCoverImg, artX, artY, artW, artH);
        } else {
            ctx.fillStyle = '#142232';
            ctx.fillRect(artX, artY, artW, artH);
        }
    }
    ctx.restore();

    // 3. Tên bài hát
    ctx.save();
    ctx.fillStyle = '#87cefa';
    ctx.font = '700 17px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🎵 ĐANG PHÁT TRÊN 2937.ML LIVE', W / 2, 412);

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 26px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    const titleLines = wrapCanvasText(ctx, songTitle, W - 160, 2);
    titleLines.forEach((line, idx) => {
        ctx.fillText(line, W / 2, 452 + idx * 34);
    });

    // Đường kẻ phân cách Light Blue
    ctx.strokeStyle = 'rgba(135, 206, 250, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 60, 520);
    ctx.lineTo(W / 2 + 60, 520);
    ctx.stroke();

    // 4. Câu Lyric / Tâm đắc (hỗ trợ nhiều dòng)
    ctx.fillStyle = '#e6f4ff';
    const rawParagraphs = ('“' + quoteText + '”').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    const quoteFontSize = rawParagraphs.length > 2 ? 24 : 28;
    const quoteLineHeight = rawParagraphs.length > 2 ? 34 : 40;
    ctx.font = `italic 700 ${quoteFontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
    const quoteLines = [];
    for (const para of rawParagraphs) {
        const wrapped = wrapCanvasText(ctx, para, W - 160, 5 - quoteLines.length);
        quoteLines.push(...wrapped);
        if (quoteLines.length >= 5) break;
    }
    const startY = quoteLines.length > 3 ? 560 : 580;
    quoteLines.slice(0, 5).forEach((line, idx) => {
        ctx.fillText(line, W / 2, startY + idx * quoteLineHeight);
    });

    // 5. Chân thẻ (Người chia sẻ & thương hiệu)
    ctx.fillStyle = '#b4c3d1';
    ctx.font = '600 18px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    ctx.fillText(`Người nghe: ${listenerName}  •  2937.ML Trạm Nhạc Trực Tuyến`, W / 2, H - 78);
    ctx.restore();
}

function downloadSongCardImage() {
    renderSongCardCanvas();
    const canvas = document.getElementById('song-card-canvas');
    if (!canvas) return;
    try {
        const link = document.createElement('a');
        link.download = '2937ML-SongCard-' + Date.now() + '.png';
        link.href = canvas.toDataURL('image/png');
        link.click();
        if (typeof showToastNotification === 'function') {
            showToastNotification('📸 Đã tải Thẻ Bài Hát về máy!');
        }
    } catch (err) {
        console.warn('Download canvas fallback:', err);
    }
}

function shareSongCardToChat() {
    const songTitle = (document.getElementById('welcome-title')?.textContent || '2937.ML Live').trim();
    const quote = (document.getElementById('song-card-quote-input')?.value || 'Âm nhạc kết nối mọi khoảnh khắc tại 2937.ML Live ✨').trim();
    const videoId = window.currentVideoId || '';
    const msgId = 'scard-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7);
    const meta = getLocalCurrentUserMeta();

    closeSongCardModal();

    emitLocalChatMessage({
        id: msgId,
        ...meta,
        text: `🎵 Đã chia sẻ Thẻ Bài Hát: ${songTitle}`,
        type: 'song_card',
        songCard: {
            songTitle,
            quote,
            videoId,
            theme: selectedSongCardTheme,
            listenerName: (meta.name || 'Thành viên').replace(/😎/g, '').trim()
        }
    });

    if (typeof showToastNotification === 'function') {
        showToastNotification('🎵 Đã chia sẻ Thẻ Bài Hát vào phòng chat!');
    }

    if (typeof socket !== 'undefined' && socket) {
        socket.emit('shareSongCard', {
            id: msgId,
            songTitle,
            quote,
            videoId,
            theme: selectedSongCardTheme
        });
    }
}
