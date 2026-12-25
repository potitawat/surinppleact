/**
 * LINE LIFF Activity Calendar & Role-Based Permission Matrix
 * Supports:
 *  - Live mode: LINE LIFF SDK v2 + Google Apps Script JSON Backend (Google Sheets)
 *  - Demo mode: Instant local interactive simulation with multi-user LINE switcher
 */

(() => {
  const STORAGE_KEY = "line_liff_calendar_state_v1";
  const THAI_MONTHS = [
    "มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน",
    "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"
  ];

  const cfg = window.APP_CONFIG || { LIFF_ID: "", GAS_API_URL: "", ORG_NAME: "ปฏิทินกิจกรรมองค์กร" };
  const urlParams = new URLSearchParams(window.location.search);
  const activeLiffId = (cfg.LIFF_ID || urlParams.get("liffId") || "").trim();
  const isLiveMode = Boolean(activeLiffId && cfg.GAS_API_URL);

  function pad2(n) {
    return String(n).padStart(2, "0");
  }

  function toIsoDate(d) {
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  }

  function addDaysIso(baseDate, offsetDays) {
    const d = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate() + offsetDays);
    return toIsoDate(d);
  }

  function formatThaiDate(isoStr) {
    if (!isoStr) return "-";
    const [y, m, d] = isoStr.split("-").map(Number);
    return `${d} ${THAI_MONTHS[m - 1]} ${y + 543}`;
  }

  function escapeHtml(str) {
    const div = document.createElement("div");
    div.textContent = str ?? "";
    return div.innerHTML;
  }

  function buildSeedData() {
    const today = new Date();
    const groups = [
      { id: "g_public", name: "ส่วนกลาง (ทุกคน)", kind: "tier", rank: 1, color: "#06C755" },
      { id: "g_lv1", name: "ระดับ 1 - เจ้าหน้าที่", kind: "tier", rank: 2, color: "#0284C7" },
      { id: "g_lv2", name: "ระดับ 2 - หัวหน้าชุด", kind: "tier", rank: 3, color: "#2563EB" },
      { id: "g_lv3", name: "ระดับ 3 - ผู้จัดการ", kind: "tier", rank: 4, color: "#D97706" },
      { id: "g_lv4", name: "ระดับ 4 - ผู้บริหาร", kind: "tier", rank: 5, color: "#E11D48" },
      { id: "g_sales", name: "ฝ่ายขายและการตลาด", kind: "group", rank: 0, color: "#EA580C" },
      { id: "g_hr", name: "ฝ่ายบุคคลและธุรการ", kind: "group", rank: 0, color: "#0D9488" }
    ];

    const allGroupIds = groups.map((g) => g.id);

    const members = [
      {
        userId: "U_demo_super",
        lineName: "Somchai.J",
        realName: "สมชาย ใจดี",
        department: "ผู้ดูแลระบบกลาง",
        avatarColor: "#06C755",
        isSuperAdmin: true,
        viewGroups: [...allGroupIds],
        postGroups: [...allGroupIds]
      },
      {
        userId: "U_demo_mgr",
        lineName: "Wipa_Sales",
        realName: "วิภา เก่งการ",
        department: "ผู้จัดการฝ่ายขาย",
        avatarColor: "#D97706",
        isSuperAdmin: false,
        viewGroups: ["g_public", "g_lv1", "g_lv2", "g_lv3", "g_sales"],
        postGroups: ["g_lv3", "g_sales"]
      },
      {
        userId: "U_demo_hr",
        lineName: "Thana.HR",
        realName: "ธนา รักษ์งาน",
        department: "หัวหน้าฝ่ายบุคคล",
        avatarColor: "#0D9488",
        isSuperAdmin: false,
        viewGroups: ["g_public", "g_lv1", "g_lv2", "g_hr"],
        postGroups: ["g_public", "g_hr"]
      },
      {
        userId: "U_demo_staff",
        lineName: "Mintra 🌸",
        realName: "มินตรา สุขใจ",
        department: "เจ้าหน้าที่ฝ่ายขาย",
        avatarColor: "#0284C7",
        isSuperAdmin: false,
        viewGroups: ["g_public", "g_lv1", "g_sales"],
        postGroups: []
      },
      {
        userId: "U_demo_new",
        lineName: "Kitti_99",
        realName: "กิตติ คนใหม่",
        department: "สมาชิกใหม่ (รออนุมัติสิทธิ์เพิ่ม)",
        avatarColor: "#475569",
        isSuperAdmin: false,
        viewGroups: ["g_public"],
        postGroups: []
      }
    ];

    const events = [
      {
        id: "ev_1",
        title: "ประชุม Town Hall ประจำเดือน",
        date: addDaysIso(today, 0),
        endDate: addDaysIso(today, 0),
        startTime: "09:30",
        endTime: "11:00",
        allDay: false,
        location: "ห้องประชุมใหญ่ ชั้น 4 / Live",
        description: "อัปเดตภาพรวมผลงานประจำเดือนและกิจกรรมสวัสดิการพนักงานทุกคน",
        groupIds: ["g_public"],
        createdBy: "U_demo_hr",
        createdByName: "ธนา รักษ์งาน"
      },
      {
        id: "ev_2",
        title: "ทบทวนเป้าแคมเปญไตรมาสใหม่",
        date: addDaysIso(today, 0),
        endDate: addDaysIso(today, 0),
        startTime: "14:00",
        endTime: "15:30",
        allDay: false,
        location: "ห้องประชุม B2",
        description: "เตรียมตัวเลขยอดขายรายภูมิภาคและแผนโปรโมชันลูกค้าองค์กร",
        groupIds: ["g_sales"],
        createdBy: "U_demo_mgr",
        createdByName: "วิภา เก่งการ"
      },
      {
        id: "ev_3",
        title: "ประชุมคณะผู้บริหารระดับสูง (Board Review)",
        date: addDaysIso(today, 2),
        endDate: addDaysIso(today, 2),
        startTime: "10:00",
        endTime: "12:00",
        allDay: false,
        location: "ห้อง Boardroom ชั้น 8",
        description: "วาระลับเฉพาะระดับผู้บริหาร: พิจารณางบลงทุนประจำปี",
        groupIds: ["g_lv4"],
        createdBy: "U_demo_super",
        createdByName: "สมชาย ใจดี"
      },
      {
        id: "ev_4",
        title: "อบรมมาตรฐานการปฏิบัติงานประจำสัปดาห์",
        date: addDaysIso(today, 3),
        endDate: addDaysIso(today, 3),
        startTime: "13:00",
        endTime: "16:00",
        allDay: false,
        location: "Online Zoom",
        description: "สำหรับเจ้าหน้าที่ระดับ 1 ขึ้นไป",
        groupIds: ["g_lv1"],
        createdBy: "U_demo_super",
        createdByName: "สมชาย ใจดี"
      },
      {
        id: "ev_5",
        title: "ประชุมวางอัตรากำลังคนและประเมินผล",
        date: addDaysIso(today, 5),
        endDate: addDaysIso(today, 5),
        startTime: "10:30",
        endTime: "12:00",
        allDay: false,
        location: "ห้องประชุม HR",
        description: "ร่วมกันระหว่างระดับผู้จัดการและฝ่ายบุคคล",
        groupIds: ["g_lv3", "g_hr"],
        createdBy: "U_demo_mgr",
        createdByName: "วิภา เก่งการ"
      },
      {
        id: "ev_6",
        title: "กิจกรรม Outing & Workshop หัวหน้าชุด",
        date: addDaysIso(today, 7),
        endDate: addDaysIso(today, 8),
        startTime: "",
        endTime: "",
        allDay: true,
        location: "ศูนย์สัมมนาเขาใหญ่",
        description: "พัฒนาทักษะภาวะผู้นำสำหรับหัวหน้าชุด (ระดับ 2 ขึ้นไปที่มีสิทธิ์ดูระดับ 2)",
        groupIds: ["g_lv2"],
        createdBy: "U_demo_super",
        createdByName: "สมชาย ใจดี"
      }
    ];

    return {
      defaultNewMemberGroup: "g_public",
      groups,
      members,
      events
    };
  }

  // Application State
  const now = new Date();
  let db = loadLocalDb();
  let state = {
    currentUserId: db.members[0]?.userId || "U_demo_super",
    lineAccessToken: "",
    activePrimaryTab: "calendar", // 'calendar' | 'settings'
    activeSettingsSubTab: "members", // 'members' | 'groups'
    calendarViewMode: "month", // 'month' | 'agenda'
    viewYear: now.getFullYear(),
    viewMonth: now.getMonth(),
    selectedDateIso: toIsoDate(now),
    selectedGroupFilter: "all",
    activeDetailEventId: null,
    isTableCardMode: window.innerWidth < 760
  };

  function loadLocalDb() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.groups) && Array.isArray(parsed.members)) {
          return parsed;
        }
      }
    } catch (_) {
      // Fallback to seed data
    }
    const seeded = buildSeedData();
    saveLocalDb(seeded);
    return seeded;
  }

  function saveLocalDb(nextDb = db) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextDb));
    } catch (_) {
      // Ignore storage quota issues
    }
  }

  function getCurrentMember() {
    return db.members.find((m) => m.userId === state.currentUserId) || db.members[0];
  }

  function getGroupById(gid) {
    return db.groups.find((g) => g.id === gid);
  }

  function canUserViewEvent(member, ev) {
    if (!member) return false;
    if (member.isSuperAdmin) return true;
    const allowed = new Set(member.viewGroups || []);
    return (ev.groupIds || []).some((gid) => allowed.has(gid));
  }

  function canUserEditEvent(member, ev) {
    if (!member || !ev) return false;
    if (member.isSuperAdmin) return true;
    const postable = new Set(member.postGroups || []);
    return (ev.groupIds || []).some((gid) => postable.has(gid));
  }

  function getVisibleEventsForCurrentUser() {
    const member = getCurrentMember();
    return db.events
      .filter((ev) => canUserViewEvent(member, ev))
      .filter((ev) => {
        if (state.selectedGroupFilter === "all") return true;
        return (ev.groupIds || []).includes(state.selectedGroupFilter);
      })
      .sort((a, b) => {
        if (a.date !== b.date) return a.date.localeCompare(b.date);
        if (a.allDay !== b.allDay) return a.allDay ? -1 : 1;
        return (a.startTime || "").localeCompare(b.startTime || "");
      });
  }

  function doesEventOccurOnDate(ev, dateIso) {
    const start = ev.date;
    const end = ev.endDate && ev.endDate >= start ? ev.endDate : start;
    return dateIso >= start && dateIso <= end;
  }

  function showToast(message) {
    const el = document.getElementById("toastMsg");
    if (!el) return;
    el.textContent = message;
    el.hidden = false;
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => {
      el.hidden = true;
    }, 2600);
  }

  // ==================== GAS BACKEND SYNC (LIVE MODE) ====================
  async function callGasApi(action, payload = {}) {
    if (!isLiveMode) return null;
    const res = await fetch(cfg.GAS_API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        action,
        accessToken: state.lineAccessToken,
        ...payload
      })
    });
    const json = await res.json();
    if (!json.ok) {
      throw new Error(json.error || "เกิดข้อผิดพลาดจากเซิร์ฟเวอร์");
    }
    return json.data;
  }

  async function initAuthentication() {
    document.getElementById("orgTitle").textContent = cfg.ORG_NAME || "ปฏิทินกิจกรรมองค์กร";
    const inLineClient = /Line\//i.test(navigator.userAgent || "");

    if (!activeLiffId) {
      // Demo Mode active (works immediately inside LINE in-app browser or any mobile/desktop browser)
      document.getElementById("demoBar").hidden = false;
      document.getElementById("authModeSubtitle").textContent = inLineClient
        ? "เปิดในแอป LINE บนมือถือแล้ว (โหมดจำลองสิทธิ์)"
        : "โหมดจำลองการทำงาน LINE LIFF (พร้อมเชื่อมต่อจริงได้ทันที)";
      renderDemoUserSelect();
      renderAll();
      return;
    }

    // Real LINE LIFF SDK Mode — keep UI completely clean (hide demo bar unless ?demo=1)
    const showDemo = urlParams.get("demo") === "1";
    document.getElementById("demoBar").hidden = !showDemo;

    try {
      await window.liff.init({ liffId: activeLiffId });
      if (!window.liff.isLoggedIn()) {
        window.liff.login();
        return;
      }
      state.lineAccessToken = window.liff.getAccessToken();
      const profile = await window.liff.getProfile();
      state.currentUserId = profile.userId;

      if (isLiveMode) {
        document.getElementById("authModeSubtitle").textContent = "ยืนยันตัวตนผ่าน LINE แล้ว";
        const bootstrap = await callGasApi("bootstrap", {
          displayName: profile.displayName
        });
        if (bootstrap) {
          db = bootstrap;
          const me = getCurrentMember();
          if (me && profile.pictureUrl) {
            me.pictureUrl = profile.pictureUrl;
          }
          renderAll();
          if (me && !me.department) {
            openProfileDialog();
          } else {
            applyDeepLinkMode();
          }
        }
      } else {
        // Standalone LIFF Auth + Local Preview DB (before Google Sheets is attached)
        document.getElementById("authModeSubtitle").textContent = "ยืนยันตัวตนผ่าน LINE แล้ว";
        let existing = db.members.find((m) => m.userId === profile.userId);
        if (!existing) {
          const allGroupIds = db.groups.map((g) => g.id);
          existing = {
            userId: profile.userId,
            lineName: profile.displayName,
            realName: profile.displayName,
            department: "บัญชี LINE ของคุณ",
            avatarColor: "#06C755",
            pictureUrl: profile.pictureUrl || "",
            isSuperAdmin: true,
            viewGroups: [...allGroupIds],
            postGroups: [...allGroupIds]
          };
          db.members.unshift(existing);
          saveLocalDb();
        } else if (profile.pictureUrl) {
          existing.pictureUrl = profile.pictureUrl;
        }
        renderAll();
        applyDeepLinkMode();
      }
    } catch (err) {
      showToast(`เชื่อมต่อ LINE LIFF ไม่สำเร็จ: ${err.message}`);
      renderAll();
    }
  }

  function formatThaiDateTime(isoDateTime) {
    if (!isoDateTime) return "ยังไม่มีการแก้ไข";
    const d = new Date(isoDateTime);
    if (Number.isNaN(d.getTime())) return String(isoDateTime);
    const day = d.getDate();
    const month = THAI_MONTHS[d.getMonth()];
    const year = d.getFullYear() + 543;
    const hh = pad2(d.getHours());
    const mm = pad2(d.getMinutes());
    return `${day} ${month} ${year} เวลา ${hh}:${mm} น.`;
  }

  function showNoPermissionDialog(actionName) {
    const me = getCurrentMember();
    const dlg = document.getElementById("noPermDialog");
    const msgEl = document.getElementById("noPermMessage");
    if (!dlg || !msgEl) {
      showToast(`บัญชี LINE ของคุณยังไม่มีสิทธิ์${actionName}`);
      return;
    }
    msgEl.textContent = `บัญชี LINE "${me?.realName || me?.lineName || "ของคุณ"}" ยังไม่ได้รับสิทธิ์ในการ${actionName} (เข้าดูปฏิทินได้อย่างเดียว) กรุณาติดต่อผู้ดูแลระบบเพื่อเปิดสิทธิ์ให้ในหน้าตั้งค่าครับ`;
    dlg.showModal();
  }

  function openEditPickerDialog() {
    const me = getCurrentMember();
    const canPost = me?.isSuperAdmin || (me?.postGroups && me.postGroups.length > 0);
    if (!canPost) {
      showNoPermissionDialog("แก้ไขกิจกรรม");
      return;
    }

    const editableEvents = db.events
      .filter((ev) => canUserEditEvent(me, ev))
      .sort((a, b) => a.date.localeCompare(b.date) || (a.startTime || "").localeCompare(b.startTime || ""));

    const body = document.getElementById("editPickerBody");
    if (editableEvents.length === 0) {
      body.innerHTML = `<div class="empty-state">ยังไม่มีกิจกรรมในกลุ่มที่คุณมีสิทธิ์แก้ไข</div>`;
    } else {
      body.innerHTML = editableEvents
        .map((ev) => {
          const groups = (ev.groupIds || []).map(getGroupById).filter(Boolean);
          const color = groups[0]?.color || "#06C755";
          const timeText = ev.allDay
            ? "ตลอดวัน"
            : `${ev.startTime || "-"}${ev.endTime ? ` - ${ev.endTime}` : ""} น.`;
          return `
            <div class="event-card" style="cursor:default;align-items:center;">
              <span class="event-color-bar" style="background:${escapeHtml(color)};align-self:stretch;"></span>
              <div class="event-card-body">
                <div class="event-time-badge">${escapeHtml(formatThaiDate(ev.date))} • ${escapeHtml(timeText)}</div>
                <div class="event-title">${escapeHtml(ev.title)}</div>
                <div style="display:flex;gap:0.4rem;margin-top:0.45rem;">
                  <button type="button" class="btn btn-primary btn-sm" data-pick-edit="${escapeHtml(ev.id)}">แก้ไข</button>
                  <button type="button" class="btn btn-danger btn-sm" data-pick-delete="${escapeHtml(ev.id)}">ลบ</button>
                </div>
              </div>
            </div>
          `;
        })
        .join("");
    }

    document.getElementById("editPickerDialog").showModal();
  }

  function applyDeepLinkMode() {
    const params = new URLSearchParams(window.location.search);
    let mode = params.get("mode");
    // Support LINE LIFF liff.state redirect parameter
    if (!mode && params.get("liff.state")) {
      const stateStr = params.get("liff.state");
      const qIdx = stateStr.indexOf("?");
      if (qIdx >= 0) {
        mode = new URLSearchParams(stateStr.slice(qIdx + 1)).get("mode");
      }
    }
    if (!mode) return;

    const me = getCurrentMember();
    if (mode === "agenda") {
      state.activePrimaryTab = "calendar";
      state.calendarViewMode = "agenda";
      renderAll();
    } else if (mode === "settings") {
      if (me?.isSuperAdmin) {
        state.activePrimaryTab = "settings";
        renderAll();
      } else {
        showNoPermissionDialog("ตั้งค่าสิทธิ์สมาชิก");
      }
    } else if (mode === "add") {
      const canPost = me?.isSuperAdmin || (me?.postGroups && me.postGroups.length > 0);
      if (canPost) {
        openEventFormDialog();
      } else {
        showNoPermissionDialog("เพิ่มกิจกรรม");
      }
    } else if (mode === "edit") {
      openEditPickerDialog();
    } else if (mode === "profile") {
      openProfileDialog();
    }
  }

  // ==================== RENDERING ====================
  function renderDemoUserSelect() {
    const sel = document.getElementById("demoUserSelect");
    if (!sel) return;
    sel.innerHTML = db.members
      .map((m) => {
        const tag = m.isSuperAdmin
          ? "Super Admin (เข้า Settings ได้)"
          : m.postGroups.length > 0
          ? `Admin ลงกิจกรรม (${m.postGroups.length} กลุ่ม)`
          : `สมาชิกดูอย่างเดียว (${m.viewGroups.length} กลุ่ม)`;
        const selected = m.userId === state.currentUserId ? "selected" : "";
        return `<option value="${escapeHtml(m.userId)}" ${selected}>${escapeHtml(m.realName)} — ${escapeHtml(tag)}</option>`;
      })
      .join("");
  }

  function renderHeaderAndTabs() {
    const member = getCurrentMember();
    if (!member) return;

    const avatarEl = document.getElementById("currentUserAvatar");
    if (member.pictureUrl) {
      avatarEl.textContent = "";
      avatarEl.style.backgroundImage = `url("${encodeURI(member.pictureUrl)}")`;
      avatarEl.style.backgroundSize = "cover";
      avatarEl.style.backgroundPosition = "center";
    } else {
      avatarEl.style.backgroundImage = "none";
      avatarEl.textContent = (member.realName || member.lineName || "?").trim().charAt(0);
      avatarEl.style.backgroundColor = member.avatarColor || "#06C755";
    }

    document.getElementById("currentUserName").textContent = member.realName || member.lineName;

    const viewCount = member.isSuperAdmin ? db.groups.length : (member.viewGroups || []).length;
    const postCount = member.isSuperAdmin ? db.groups.length : (member.postGroups || []).length;
    const roleDesc = member.isSuperAdmin
      ? "ผู้ดูแลหลัก"
      : postCount > 0
      ? `ดู ${viewCount} • ลง ${postCount} กลุ่ม`
      : viewCount > 0
      ? `ดูได้ ${viewCount} กลุ่ม`
      : "รออนุมัติสิทธิ์";
    document.getElementById("currentUserRoleSummary").textContent = roleDesc;

    // Show/hide Settings Tab (Super Admin only)
    const settingsTabBtn = document.getElementById("tabBtnSettings");
    settingsTabBtn.hidden = !member.isSuperAdmin;
    if (!member.isSuperAdmin && state.activePrimaryTab === "settings") {
      state.activePrimaryTab = "calendar";
    }

    const calTabBtn = document.getElementById("tabBtnCalendar");
    const isCal = state.activePrimaryTab === "calendar";
    calTabBtn.setAttribute("aria-selected", String(isCal));
    settingsTabBtn.setAttribute("aria-selected", String(!isCal));
    document.getElementById("panelCalendar").hidden = !isCal;
    document.getElementById("panelSettings").hidden = isCal;

    // Show/hide "+ ลงกิจกรรม" buttons
    const canPostAny = member.isSuperAdmin || (member.postGroups && member.postGroups.length > 0);
    document.getElementById("btnNewEventTop").hidden = !canPostAny;
    document.getElementById("fabNewEvent").hidden = !(canPostAny && isCal);
    document.getElementById("btnAddOnSelectedDate").hidden = !canPostAny;

    // Reset filter if current user no longer has view access to filtered group
    if (
      state.selectedGroupFilter !== "all" &&
      !member.isSuperAdmin &&
      !(member.viewGroups || []).includes(state.selectedGroupFilter)
    ) {
      state.selectedGroupFilter = "all";
    }
  }

  function renderAccessFilterStrip() {
    const member = getCurrentMember();
    if (!member) return;

    const allowedGroups = member.isSuperAdmin
      ? db.groups
      : db.groups.filter((g) => (member.viewGroups || []).includes(g.id));

    const postGroups = member.isSuperAdmin
      ? db.groups
      : db.groups.filter((g) => (member.postGroups || []).includes(g.id));

    const lastUpdatedEl = document.getElementById("lastUpdatedBanner");
    if (lastUpdatedEl) {
      lastUpdatedEl.textContent = `อัปเดตล่าสุด: ${formatThaiDateTime(db.lastUpdatedAt)}`;
    }

    const greetingEl = document.getElementById("greetingLine");
    if (greetingEl) {
      greetingEl.textContent =
        allowedGroups.length > 0
          ? `ดูได้ ${allowedGroups.length} กลุ่ม`
          : "รออนุมัติสิทธิ์เข้าดู";
    }

    const postBadgeEl = document.getElementById("postCapabilityBadge");
    if (postBadgeEl) {
      postBadgeEl.textContent =
        postGroups.length > 0
          ? ` • ลงกิจกรรมได้ ${postGroups.length} กลุ่ม`
          : " • เข้าดูอย่างเดียว";
    }

    const strip = document.getElementById("groupFilterStrip");
    if (allowedGroups.length === 0) {
      strip.innerHTML = "";
      return;
    }

    const chips = [
      `<button type="button" class="chip-filter" data-filter-group="all" aria-pressed="${state.selectedGroupFilter === "all"}">
        ทั้งหมด (${getVisibleEventsCountForGroup("all")})
      </button>`
    ];

    for (const g of allowedGroups) {
      const pressed = state.selectedGroupFilter === g.id;
      const count = getVisibleEventsCountForGroup(g.id);
      chips.push(
        `<button type="button" class="chip-filter" data-filter-group="${escapeHtml(g.id)}" aria-pressed="${pressed}">
          <span class="color-dot" style="background:${escapeHtml(g.color)}"></span>
          ${escapeHtml(g.name)} (${count})
        </button>`
      );
    }

    strip.innerHTML = chips.join("");
  }

  function getVisibleEventsCountForGroup(groupId) {
    const member = getCurrentMember();
    return db.events.filter((ev) => {
      if (!canUserViewEvent(member, ev)) return false;
      if (groupId === "all") return true;
      return (ev.groupIds || []).includes(groupId);
    }).length;
  }

  function renderCalendarWorkspace() {
    document.getElementById("monthYearLabel").textContent =
      `${THAI_MONTHS[state.viewMonth]} ${state.viewYear + 543}`;

    const isMonth = state.calendarViewMode === "month";
    document.getElementById("btnViewMonth").setAttribute("aria-pressed", String(isMonth));
    document.getElementById("btnViewAgenda").setAttribute("aria-pressed", String(!isMonth));
    document.getElementById("monthGridContainer").hidden = !isMonth;
    document.getElementById("agendaListContainer").hidden = isMonth;

    const visibleEvents = getVisibleEventsForCurrentUser();

    if (isMonth) {
      renderMonthGrid(visibleEvents);
    } else {
      renderAgendaView(visibleEvents);
    }

    renderSelectedDayPanel(visibleEvents);
  }

  function renderMonthGrid(visibleEvents) {
    const grid = document.getElementById("calendarDaysGrid");
    const firstOfMonth = new Date(state.viewYear, state.viewMonth, 1);
    const startWeekday = firstOfMonth.getDay();
    const gridStartDate = new Date(state.viewYear, state.viewMonth, 1 - startWeekday);
    const todayIso = toIsoDate(new Date());

    const cellsHtml = [];
    for (let i = 0; i < 42; i++) {
      const cellDate = new Date(
        gridStartDate.getFullYear(),
        gridStartDate.getMonth(),
        gridStartDate.getDate() + i
      );
      const iso = toIsoDate(cellDate);
      const isOutside = cellDate.getMonth() !== state.viewMonth;
      const isToday = iso === todayIso;
      const isSelected = iso === state.selectedDateIso;

      const dayEvents = visibleEvents.filter((ev) => doesEventOccurOnDate(ev, iso));
      const previewPills = dayEvents.slice(0, 2).map((ev) => {
        const primaryGroup = getGroupById((ev.groupIds || [])[0]);
        const bg = primaryGroup ? primaryGroup.color : "#06C755";
        return `<span class="day-event-pill" style="background:${escapeHtml(bg)}">${escapeHtml(ev.title)}</span>`;
      });
      if (dayEvents.length > 2) {
        previewPills.push(`<span class="more-count">+${dayEvents.length - 2} รายการ</span>`);
      }

      const mobileDots = dayEvents.slice(0, 4).map((ev) => {
        const primaryGroup = getGroupById((ev.groupIds || [])[0]);
        const bg = primaryGroup ? primaryGroup.color : "#06C755";
        return `<span class="color-dot" style="background:${escapeHtml(bg)}"></span>`;
      });

      const classes = [
        "day-cell",
        isOutside ? "is-outside" : "",
        isToday ? "is-today" : "",
        isSelected ? "is-selected" : ""
      ]
        .filter(Boolean)
        .join(" ");

      cellsHtml.push(`
        <button type="button" class="${classes}" data-select-date="${iso}" aria-label="วันที่ ${formatThaiDate(iso)} มี ${dayEvents.length} กิจกรรม">
          <div class="day-number-row">
            <span class="day-num">${cellDate.getDate()}</span>
          </div>
          <div class="day-events-preview">${previewPills.join("")}</div>
          <div class="day-dots-mobile">${mobileDots.join("")}</div>
        </button>
      `);
    }

    grid.innerHTML = cellsHtml.join("");
  }

  function buildEventCardHtml(ev, showFullDate = false) {
    const groups = (ev.groupIds || []).map(getGroupById).filter(Boolean);
    const barColor = groups[0]?.color || "#06C755";
    const timeText = ev.allDay
      ? "ตลอดทั้งวัน"
      : `${ev.startTime || ""}${ev.endTime ? ` - ${ev.endTime}` : ""} น.`;
    const datePrefix = showFullDate ? `${formatThaiDate(ev.date)} • ` : "";

    const groupTags = groups
      .map(
        (g) =>
          `<span class="group-tag"><span class="color-dot" style="background:${escapeHtml(g.color)}"></span>${escapeHtml(g.name)}</span>`
      )
      .join("");

    return `
      <button type="button" class="event-card" data-open-event="${escapeHtml(ev.id)}">
        <span class="event-color-bar" style="background:${escapeHtml(barColor)}"></span>
        <div class="event-card-body">
          <div class="event-time-badge">
            <span>${escapeHtml(datePrefix + timeText)}</span>
            ${ev.location ? `<span>• 📍 ${escapeHtml(ev.location)}</span>` : ""}
          </div>
          <div class="event-title">${escapeHtml(ev.title)}</div>
          <div class="event-meta">${groupTags}</div>
        </div>
      </button>
    `;
  }

  function renderAgendaView(visibleEvents) {
    const box = document.getElementById("agendaListContainer");
    const monthPrefix = `${state.viewYear}-${pad2(state.viewMonth + 1)}`;
    const monthEvents = visibleEvents.filter(
      (ev) => ev.date.startsWith(monthPrefix) || (ev.endDate && ev.endDate.startsWith(monthPrefix))
    );

    if (monthEvents.length === 0) {
      box.innerHTML = `<div class="empty-state">ไม่มีกิจกรรมในเดือนนี้ที่คุณมีสิทธิ์เข้าดู</div>`;
      return;
    }

    box.innerHTML = monthEvents.map((ev) => buildEventCardHtml(ev, true)).join("");
  }

  function renderSelectedDayPanel(visibleEvents) {
    document.getElementById("selectedDateHeading").textContent =
      `วันที่ ${formatThaiDate(state.selectedDateIso)}`;

    const dayEvents = visibleEvents.filter((ev) => doesEventOccurOnDate(ev, state.selectedDateIso));
    document.getElementById("selectedDateCount").textContent =
      dayEvents.length > 0 ? `พบ ${dayEvents.length} กิจกรรมที่คุณมีสิทธิ์ดู` : "ยังไม่มีกิจกรรมในวันนี้";

    const listEl = document.getElementById("selectedDateEvents");
    if (dayEvents.length === 0) {
      listEl.innerHTML = `<div class="empty-state">ไม่มีกิจกรรมในวันที่เลือก</div>`;
      return;
    }
    listEl.innerHTML = dayEvents.map((ev) => buildEventCardHtml(ev, false)).join("");
  }

  // ==================== SETTINGS RENDERING ====================
  function renderSettingsWorkspace() {
    const me = getCurrentMember();
    if (!me || !me.isSuperAdmin) return;

    document.getElementById("memberTotalCount").textContent = String(db.members.length);
    document.getElementById("groupTotalCount").textContent = String(db.groups.length);

    const isMembersSub = state.activeSettingsSubTab === "members";
    document.getElementById("btnSubTabMembers").setAttribute("aria-pressed", String(isMembersSub));
    document.getElementById("btnSubTabGroups").setAttribute("aria-pressed", String(!isMembersSub));
    document.getElementById("subPanelMembers").hidden = !isMembersSub;
    document.getElementById("memberSettingsToolbar").hidden = !isMembersSub;
    document.getElementById("subPanelGroups").hidden = isMembersSub;

    if (isMembersSub) {
      renderPermissionMatrixTable();
    } else {
      renderGroupsManagePanel();
    }
  }

  function renderPermissionMatrixTable() {
    const table = document.getElementById("permMatrixTable");
    table.classList.toggle("is-card-mode", state.isTableCardMode);

    const thead = document.getElementById("permTableHead");
    const tbody = document.getElementById("permTableBody");

    const groupHeaders = db.groups
      .map(
        (g) => `
        <th>
          <div style="display:inline-flex;align-items:center;gap:5px;">
            <span class="color-dot" style="background:${escapeHtml(g.color)}"></span>
            <span>${escapeHtml(g.name)}</span>
          </div>
          <div style="font-size:0.71rem;font-weight:500;color:var(--text-secondary);">
            ${g.kind === "tier" ? `ลำดับขั้น ${g.rank}` : "กลุ่มอิสระ"}
          </div>
        </th>`
      )
      .join("");

    thead.innerHTML = `
      <tr>
        <th>สมาชิก (ชื่อ / บัญชี LINE)</th>
        <th>ปุ่มลัดลำดับขั้น &amp; Super Admin</th>
        ${groupHeaders}
      </tr>
    `;

    const query = (document.getElementById("memberSearchInput").value || "").trim().toLowerCase();
    const roleFilter = document.getElementById("memberRoleFilter").value;

    const filteredMembers = db.members.filter((m) => {
      if (query) {
        const hay = `${m.realName} ${m.lineName} ${m.department}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      if (roleFilter === "poster") return m.isSuperAdmin || (m.postGroups && m.postGroups.length > 0);
      if (roleFilter === "super") return Boolean(m.isSuperAdmin);
      if (roleFilter === "unassigned") return !m.isSuperAdmin && (!m.viewGroups || m.viewGroups.length === 0);
      return true;
    });

    const tierGroups = db.groups
      .filter((g) => g.kind === "tier")
      .sort((a, b) => a.rank - b.rank);

    tbody.innerHTML = filteredMembers
      .map((m) => {
        const tierOptions = tierGroups
          .map(
            (tg) =>
              `<option value="tier:${tg.rank}">ดูลำดับขั้น 1 ถึง "${escapeHtml(tg.name)}"</option>`
          )
          .join("");

        const groupCells = db.groups
          .map((g) => {
            const hasView = m.isSuperAdmin || (m.viewGroups || []).includes(g.id);
            const hasPost = m.isSuperAdmin || (m.postGroups || []).includes(g.id);
            const disabledAttr = m.isSuperAdmin ? "disabled" : "";
            return `
              <td data-group-label="${escapeHtml(g.name)}">
                <div class="dual-check-cell">
                  <label class="check-pill is-view" title="สิทธิ์เข้าดู ${escapeHtml(g.name)}">
                    <input type="checkbox"
                      data-perm-check="view"
                      data-member-id="${escapeHtml(m.userId)}"
                      data-group-id="${escapeHtml(g.id)}"
                      ${hasView ? "checked" : ""}
                      ${disabledAttr}
                    />
                    <span>ดู</span>
                  </label>
                  <label class="check-pill is-post" title="สิทธิ์ลงกิจกรรม ${escapeHtml(g.name)}">
                    <input type="checkbox"
                      data-perm-check="post"
                      data-member-id="${escapeHtml(m.userId)}"
                      data-group-id="${escapeHtml(g.id)}"
                      ${hasPost ? "checked" : ""}
                      ${disabledAttr}
                    />
                    <span>ลง</span>
                  </label>
                </div>
              </td>
            `;
          })
          .join("");

        return `
          <tr>
            <th scope="row">
              <div style="display:flex;align-items:center;gap:0.55rem;">
                <span class="avatar" style="background:${escapeHtml(m.avatarColor || "#06C755")}">
                  ${escapeHtml((m.realName || "?").charAt(0))}
                </span>
                <div>
                  <div>${escapeHtml(m.realName)}</div>
                  <div style="font-size:0.75rem;color:var(--text-secondary);font-weight:500;">
                    LINE: ${escapeHtml(m.lineName)} ${m.department ? `• ${escapeHtml(m.department)}` : ""}
                  </div>
                </div>
              </div>
            </th>
            <td data-group-label="ตั้งค่าด่วน" data-quick-cell="true">
              <div class="quick-preset-box">
                <label class="check-pill" style="background:var(--bg-surface);width:fit-content;">
                  <input type="checkbox"
                    data-toggle-super="${escapeHtml(m.userId)}"
                    ${m.isSuperAdmin ? "checked" : ""}
                  />
                  <span>ผู้ดูแลหลัก (Settings)</span>
                </label>
                <select
                  data-quick-preset="${escapeHtml(m.userId)}"
                  class="quick-preset-select"
                  aria-label="ปุ่มลัดตั้งสิทธิ์ลำดับขั้นของ ${escapeHtml(m.realName)}"
                  ${m.isSuperAdmin ? "disabled" : ""}
                >
                  <option value="">ปุ่มลัดติ๊กลำดับขั้น...</option>
                  ${tierOptions}
                  <option value="all_view">ติ๊ก "ดู" ทุกกลุ่ม</option>
                  <option value="clear_all">ล้างสิทธิ์ทั้งหมด</option>
                </select>
              </div>
            </td>
            ${groupCells}
          </tr>
        `;
      })
      .join("");
  }

  function renderGroupsManagePanel() {
    const defaultSel = document.getElementById("defaultNewMemberGroupSelect");
    const opts = [
      `<option value="" ${!db.defaultNewMemberGroup ? "selected" : ""}>รออนุมัติสิทธิ์ (ยังไม่เห็นกลุ่มใดเลย)</option>`,
      ...db.groups.map(
        (g) =>
          `<option value="${escapeHtml(g.id)}" ${db.defaultNewMemberGroup === g.id ? "selected" : ""}>ให้เข้าดู "${escapeHtml(g.name)}" อัตโนมัติ</option>`
      )
    ];
    defaultSel.innerHTML = opts.join("");

    const grid = document.getElementById("groupsManageGrid");
    grid.innerHTML = db.groups
      .map((g) => {
        const viewersCount = db.members.filter(
          (m) => m.isSuperAdmin || (m.viewGroups || []).includes(g.id)
        ).length;
        const adminsCount = db.members.filter(
          (m) => m.isSuperAdmin || (m.postGroups || []).includes(g.id)
        ).length;

        return `
          <div class="group-manage-card">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;">
              <div style="display:flex;align-items:center;gap:0.5rem;font-weight:700;">
                <span class="color-dot" style="width:12px;height:12px;background:${escapeHtml(g.color)}"></span>
                <span>${escapeHtml(g.name)}</span>
              </div>
              <span class="group-tag">
                ${g.kind === "tier" ? `ลำดับขั้นที่ ${g.rank}` : "กลุ่มแยกอิสระ"}
              </span>
            </div>
            <div class="app-subtitle">
              สมาชิกที่มีสิทธิ์เข้าดู ${viewersCount} คน • Admin ลงกิจกรรมได้ ${adminsCount} คน
            </div>
            <div style="display:flex;gap:0.45rem;margin-top:0.25rem;">
              <button type="button" class="btn btn-secondary btn-sm" data-edit-group="${escapeHtml(g.id)}">แก้ไขชื่อ/สี</button>
              <button type="button" class="btn btn-danger btn-sm" data-delete-group="${escapeHtml(g.id)}">ลบ</button>
            </div>
          </div>
        `;
      })
      .join("");
  }

  function renderAll() {
    renderDemoUserSelect();
    renderHeaderAndTabs();
    renderAccessFilterStrip();
    renderCalendarWorkspace();
    if (state.activePrimaryTab === "settings") {
      renderSettingsWorkspace();
    }
  }

  // ==================== DIALOG ACTIONS ====================
  function openEventFormDialog(existingEvent = null, presetDateIso = null) {
    const member = getCurrentMember();
    const postableGroups = member.isSuperAdmin
      ? db.groups
      : db.groups.filter((g) => (member.postGroups || []).includes(g.id));

    if (postableGroups.length === 0) {
      showToast("บัญชีของคุณยังไม่มีสิทธิ์ลงกิจกรรม");
      return;
    }

    document.getElementById("eventFormDialogTitle").textContent = existingEvent
      ? "แก้ไขกิจกรรม"
      : "ลงกิจกรรมใหม่";
    document.getElementById("eventIdInput").value = existingEvent ? existingEvent.id : "";
    document.getElementById("eventTitleInput").value = existingEvent ? existingEvent.title : "";

    const startDate = existingEvent ? existingEvent.date : presetDateIso || state.selectedDateIso;
    document.getElementById("eventDateInput").value = startDate;
    document.getElementById("eventEndDateInput").value = existingEvent
      ? existingEvent.endDate || existingEvent.date
      : startDate;
    document.getElementById("eventStartTimeInput").value = existingEvent?.startTime || "09:00";
    document.getElementById("eventEndTimeInput").value = existingEvent?.endTime || "10:30";

    const isAllDay = Boolean(existingEvent?.allDay);
    document.getElementById("eventAllDayInput").checked = isAllDay;
    toggleTimeInputsDisabled(isAllDay);

    document.getElementById("eventLocationInput").value = existingEvent?.location || "";
    document.getElementById("eventDescInput").value = existingEvent?.description || "";

    const selectedSet = new Set(
      existingEvent ? existingEvent.groupIds : [postableGroups[0].id]
    );

    document.getElementById("eventAllowedGroupsBox").innerHTML = postableGroups
      .map(
        (g) => `
        <label class="group-check-option">
          <input type="checkbox" name="eventGroupCheck" value="${escapeHtml(g.id)}" ${selectedSet.has(g.id) ? "checked" : ""} />
          <span class="color-dot" style="background:${escapeHtml(g.color)}"></span>
          <span>${escapeHtml(g.name)}</span>
        </label>`
      )
      .join("");

    document.getElementById("eventFormDialog").showModal();
  }

  function toggleTimeInputsDisabled(isAllDay) {
    document.getElementById("eventStartTimeInput").disabled = isAllDay;
    document.getElementById("eventEndTimeInput").disabled = isAllDay;
  }

  function openEventDetailDialog(eventId) {
    const ev = db.events.find((item) => item.id === eventId);
    const member = getCurrentMember();
    if (!ev || !canUserViewEvent(member, ev)) return;

    state.activeDetailEventId = ev.id;
    document.getElementById("detailDialogTitle").textContent = ev.title;

    const groups = (ev.groupIds || []).map(getGroupById).filter(Boolean);
    const tagsHtml = groups
      .map(
        (g) =>
          `<span class="group-tag"><span class="color-dot" style="background:${escapeHtml(g.color)}"></span>${escapeHtml(g.name)}</span>`
      )
      .join(" ");

    const dateText =
      ev.endDate && ev.endDate !== ev.date
        ? `${formatThaiDate(ev.date)} ถึง ${formatThaiDate(ev.endDate)}`
        : formatThaiDate(ev.date);

    const timeText = ev.allDay
      ? "ตลอดทั้งวัน"
      : `${ev.startTime || "-"}${ev.endTime ? ` - ${ev.endTime}` : ""} น.`;

    document.getElementById("eventDetailBody").innerHTML = `
      <div style="display:flex;flex-wrap:wrap;gap:0.4rem;">${tagsHtml}</div>
      <div style="font-size:0.92rem;display:flex;flex-direction:column;gap:0.4rem;">
        <div><strong>วันที่:</strong> ${escapeHtml(dateText)}</div>
        <div><strong>เวลา:</strong> ${escapeHtml(timeText)}</div>
        ${ev.location ? `<div><strong>สถานที่:</strong> ${escapeHtml(ev.location)}</div>` : ""}
        <div><strong>ผู้ลงกิจกรรม:</strong> ${escapeHtml(ev.createdByName || "ผู้ดูแล")}</div>
      </div>
      ${
        ev.description
          ? `<div style="background:var(--bg-subtle);padding:0.8rem;border-radius:10px;font-size:0.9rem;white-space:pre-wrap;">${escapeHtml(ev.description)}</div>`
          : ""
      }
    `;

    const editable = canUserEditEvent(member, ev);
    document.getElementById("btnEditEvent").hidden = !editable;
    document.getElementById("btnDeleteEvent").hidden = !editable;

    document.getElementById("eventDetailDialog").showModal();
  }

  function openProfileDialog() {
    const me = getCurrentMember();
    if (!me) return;

    document.getElementById("profileRealNameInput").value = me.realName || "";
    document.getElementById("profileDeptInput").value = me.department || "";

    const viewNames = me.isSuperAdmin
      ? ["ทุกกลุ่ม (Super Admin)"]
      : (me.viewGroups || []).map((id) => getGroupById(id)?.name).filter(Boolean);
    const postNames = me.isSuperAdmin
      ? ["ทุกกลุ่ม (Super Admin)"]
      : (me.postGroups || []).map((id) => getGroupById(id)?.name).filter(Boolean);

    document.getElementById("myPermissionReadout").innerHTML = `
      <div><strong>บัญชี LINE:</strong> ${escapeHtml(me.lineName)}</div>
      <div style="margin-top:4px;"><strong>สิทธิ์เข้าดูปฏิทิน:</strong> ${escapeHtml(viewNames.join(", ") || "รออนุมัติสิทธิ์")}</div>
      <div style="margin-top:4px;"><strong>สิทธิ์ลงกิจกรรม:</strong> ${escapeHtml(postNames.join(", ") || "ไม่มี (ดูอย่างเดียว)")}</div>
    `;

    document.getElementById("profileDialog").showModal();
  }

  function downloadIcsForEvent(ev) {
    const cleanDate = (iso) => iso.replace(/-/g, "");
    const dtStart = ev.allDay
      ? `DTSTART;VALUE=DATE:${cleanDate(ev.date)}`
      : `DTSTART:${cleanDate(ev.date)}T${(ev.startTime || "09:00").replace(":", "")}00`;

    const endIso = ev.endDate && ev.endDate >= ev.date ? ev.endDate : ev.date;
    const dtEnd = ev.allDay
      ? `DTEND;VALUE=DATE:${cleanDate(endIso)}`
      : `DTEND:${cleanDate(endIso)}T${(ev.endTime || "10:00").replace(":", "")}00`;

    const icsLines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//LINE LIFF Org Calendar//TH",
      "BEGIN:VEVENT",
      `UID:${ev.id}@liff-calendar.local`,
      dtStart,
      dtEnd,
      `SUMMARY:${(ev.title || "").replace(/\n/g, " ")}`,
      `LOCATION:${(ev.location || "").replace(/\n/g, " ")}`,
      `DESCRIPTION:${(ev.description || "").replace(/\n/g, "\\n")}`,
      "END:VEVENT",
      "END:VCALENDAR"
    ].join("\r\n");

    const blob = new Blob([icsLines], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${ev.title || "activity"}.ics`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  // ==================== MUTATIONS & EVENT LISTENERS ====================
  function setupDialogLightDismissFallback() {
    // Modern Web Guidance mandatory fallback for browsers without native <dialog closedby="any">
    if (!("closedBy" in HTMLDialogElement.prototype)) {
      const outside = (e, dialog) => {
        const r = dialog.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
        let pressedOutside = false;
        dialog.addEventListener("pointerdown", (e) => {
          pressedOutside = outside(e, dialog);
        });
        dialog.addEventListener("pointerup", (e) => {
          if (pressedOutside && outside(e, dialog)) dialog.close();
        });
      }
    }

    document.addEventListener("click", (e) => {
      const closeBtn = e.target.closest("[data-close-dialog]");
      if (closeBtn) {
        const dlg = document.getElementById(closeBtn.dataset.closeDialog);
        if (dlg) dlg.close();
      }
    });
  }

  function bindEvents() {
    setupDialogLightDismissFallback();

    // Demo user switcher
    document.getElementById("demoUserSelect").addEventListener("change", (e) => {
      state.currentUserId = e.target.value;
      const member = getCurrentMember();
      showToast(`สลับเป็นบัญชี LINE: ${member.realName}`);
      renderAll();
    });

    // Simulate new LINE LIFF login
    document.getElementById("btnSimulateNewUser").addEventListener("click", () => {
      const idx = db.members.length + 1;
      const defaultGroups = db.defaultNewMemberGroup ? [db.defaultNewMemberGroup] : [];
      const newMember = {
        userId: `U_sim_${Date.now()}`,
        lineName: `LineUser_${idx}`,
        realName: `สมาชิกใหม่ คนที่ ${idx}`,
        department: "",
        avatarColor: "#0284C7",
        isSuperAdmin: false,
        viewGroups: defaultGroups,
        postGroups: []
      };
      db.members.push(newMember);
      saveLocalDb();
      state.currentUserId = newMember.userId;
      renderAll();
      openProfileDialog();
      showToast("จำลองสมาชิกใหม่เข้าผ่าน LINE LIFF แล้ว");
    });

    // Primary Tabs
    document.getElementById("tabBtnCalendar").addEventListener("click", () => {
      state.activePrimaryTab = "calendar";
      renderAll();
    });

    document.getElementById("tabBtnSettings").addEventListener("click", () => {
      const me = getCurrentMember();
      if (!me?.isSuperAdmin) return;
      state.activePrimaryTab = "settings";
      renderAll();
    });

    // Profile buttons
    document.getElementById("btnProfilePill").addEventListener("click", openProfileDialog);
    document.getElementById("btnEditMyProfile")?.addEventListener("click", openProfileDialog);

    document.getElementById("profileForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const me = getCurrentMember();
      if (!me) return;
      me.realName = document.getElementById("profileRealNameInput").value.trim() || me.lineName;
      me.department = document.getElementById("profileDeptInput").value.trim();
      saveLocalDb();
      if (isLiveMode) {
        await callGasApi("updateMyProfile", { realName: me.realName, department: me.department });
      }
      document.getElementById("profileDialog").close();
      renderAll();
      showToast("บันทึกข้อมูลสมาชิกเรียบร้อย");
    });

    // Calendar Navigation & View Mode
    document.getElementById("btnPrevMonth").addEventListener("click", () => {
      state.viewMonth -= 1;
      if (state.viewMonth < 0) {
        state.viewMonth = 11;
        state.viewYear -= 1;
      }
      renderCalendarWorkspace();
    });

    document.getElementById("btnNextMonth").addEventListener("click", () => {
      state.viewMonth += 1;
      if (state.viewMonth > 11) {
        state.viewMonth = 0;
        state.viewYear += 1;
      }
      renderCalendarWorkspace();
    });

    document.getElementById("btnToday").addEventListener("click", () => {
      const t = new Date();
      state.viewYear = t.getFullYear();
      state.viewMonth = t.getMonth();
      state.selectedDateIso = toIsoDate(t);
      renderCalendarWorkspace();
    });

    document.getElementById("btnViewMonth").addEventListener("click", () => {
      state.calendarViewMode = "month";
      renderCalendarWorkspace();
    });

    document.getElementById("btnViewAgenda").addEventListener("click", () => {
      state.calendarViewMode = "agenda";
      renderCalendarWorkspace();
    });

    // Filter chips, day selection, event cards
    document.getElementById("groupFilterStrip").addEventListener("click", (e) => {
      const btn = e.target.closest("[data-filter-group]");
      if (!btn) return;
      state.selectedGroupFilter = btn.dataset.filterGroup;
      renderAccessFilterStrip();
      renderCalendarWorkspace();
    });

    document.getElementById("calendarDaysGrid").addEventListener("click", (e) => {
      const cell = e.target.closest("[data-select-date]");
      if (!cell) return;
      state.selectedDateIso = cell.dataset.selectDate;
      const [y, m] = state.selectedDateIso.split("-").map(Number);
      state.viewYear = y;
      state.viewMonth = m - 1;
      renderCalendarWorkspace();
    });

    document.getElementById("panelCalendar").addEventListener("click", (e) => {
      const card = e.target.closest("[data-open-event]");
      if (card) {
        openEventDetailDialog(card.dataset.openEvent);
      }
    });

    // New / Edit Event
    document.getElementById("btnNewEventTop").addEventListener("click", () => openEventFormDialog());
    document.getElementById("fabNewEvent").addEventListener("click", () => openEventFormDialog());
    document.getElementById("btnAddOnSelectedDate").addEventListener("click", () =>
      openEventFormDialog(null, state.selectedDateIso)
    );

    document.getElementById("eventAllDayInput").addEventListener("change", (e) => {
      toggleTimeInputsDisabled(e.target.checked);
    });

    document.getElementById("eventDateInput").addEventListener("change", (e) => {
      const endInput = document.getElementById("eventEndDateInput");
      if (!endInput.value || endInput.value < e.target.value) {
        endInput.value = e.target.value;
      }
    });

    document.getElementById("eventForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const checkedGroups = Array.from(
        document.querySelectorAll('input[name="eventGroupCheck"]:checked')
      ).map((el) => el.value);

      if (checkedGroups.length === 0) {
        showToast("กรุณาติ๊กเลือกระดับ/กลุ่มอย่างน้อย 1 กลุ่ม");
        return;
      }

      const me = getCurrentMember();
      const existingId = document.getElementById("eventIdInput").value;
      const startDate = document.getElementById("eventDateInput").value;
      const rawEnd = document.getElementById("eventEndDateInput").value || startDate;
      const endDate = rawEnd >= startDate ? rawEnd : startDate;
      const allDay = document.getElementById("eventAllDayInput").checked;

      const payload = {
        id: existingId || `ev_${Date.now()}`,
        title: document.getElementById("eventTitleInput").value.trim(),
        date: startDate,
        endDate,
        startTime: allDay ? "" : document.getElementById("eventStartTimeInput").value,
        endTime: allDay ? "" : document.getElementById("eventEndTimeInput").value,
        allDay,
        location: document.getElementById("eventLocationInput").value.trim(),
        description: document.getElementById("eventDescInput").value.trim(),
        groupIds: checkedGroups,
        createdBy: me.userId,
        createdByName: me.realName
      };

      const idx = db.events.findIndex((item) => item.id === payload.id);
      if (idx >= 0) {
        db.events[idx] = payload;
      } else {
        db.events.push(payload);
      }

      db.lastUpdatedAt = new Date().toISOString();
      saveLocalDb();
      if (isLiveMode) {
        await callGasApi("saveEvent", { event: payload });
      }

      state.selectedDateIso = startDate;
      const [y, m] = startDate.split("-").map(Number);
      state.viewYear = y;
      state.viewMonth = m - 1;

      document.getElementById("eventFormDialog").close();
      renderAll();
      showToast(existingId ? "อัปเดตกิจกรรมเรียบร้อย" : "ลงกิจกรรมใหม่เรียบร้อย");
    });

    // Edit Picker Dialog Actions (?mode=edit)
    document.getElementById("editPickerBody")?.addEventListener("click", async (e) => {
      const editBtn = e.target.closest("[data-pick-edit]");
      if (editBtn) {
        const ev = db.events.find((item) => item.id === editBtn.dataset.pickEdit);
        if (!ev) return;
        document.getElementById("editPickerDialog").close();
        openEventFormDialog(ev);
        return;
      }

      const delBtn = e.target.closest("[data-pick-delete]");
      if (delBtn) {
        const evId = delBtn.dataset.pickDelete;
        db.events = db.events.filter((item) => item.id !== evId);
        db.lastUpdatedAt = new Date().toISOString();
        saveLocalDb();
        if (isLiveMode) {
          await callGasApi("deleteEvent", { eventId: evId });
        }
        renderAll();
        openEditPickerDialog();
        showToast("ลบกิจกรรมแล้ว");
      }
    });

    // Event Detail Actions
    document.getElementById("btnExportIcs").addEventListener("click", () => {
      const ev = db.events.find((item) => item.id === state.activeDetailEventId);
      if (ev) downloadIcsForEvent(ev);
    });

    document.getElementById("btnEditEvent").addEventListener("click", () => {
      const ev = db.events.find((item) => item.id === state.activeDetailEventId);
      if (!ev) return;
      document.getElementById("eventDetailDialog").close();
      openEventFormDialog(ev);
    });

    document.getElementById("btnDeleteEvent").addEventListener("click", async () => {
      const ev = db.events.find((item) => item.id === state.activeDetailEventId);
      if (!ev) return;
      db.events = db.events.filter((item) => item.id !== ev.id);
      db.lastUpdatedAt = new Date().toISOString();
      saveLocalDb();
      if (isLiveMode) {
        await callGasApi("deleteEvent", { eventId: ev.id });
      }
      document.getElementById("eventDetailDialog").close();
      renderAll();
      showToast("ลบกิจกรรมแล้ว");
    });

    // Settings Sub-tabs & Filters
    document.getElementById("btnSubTabMembers").addEventListener("click", () => {
      state.activeSettingsSubTab = "members";
      renderSettingsWorkspace();
    });

    document.getElementById("btnSubTabGroups").addEventListener("click", () => {
      state.activeSettingsSubTab = "groups";
      renderSettingsWorkspace();
    });

    document.getElementById("memberSearchInput").addEventListener("input", renderPermissionMatrixTable);
    document.getElementById("memberRoleFilter").addEventListener("change", renderPermissionMatrixTable);

    document.getElementById("btnToggleMobileCardMode").addEventListener("click", () => {
      state.isTableCardMode = !state.isTableCardMode;
      renderPermissionMatrixTable();
    });

    // Permission Matrix Checkboxes & Quick Hierarchy Helper
    document.getElementById("permTableBody").addEventListener("change", async (e) => {
      const target = e.target;

      // 1. View / Post Checkboxes
      if (target.dataset.permCheck) {
        const permKind = target.dataset.permCheck; // 'view' | 'post'
        const memberId = target.dataset.memberId;
        const groupId = target.dataset.groupId;
        const member = db.members.find((m) => m.userId === memberId);
        if (!member) return;

        const viewSet = new Set(member.viewGroups || []);
        const postSet = new Set(member.postGroups || []);

        if (permKind === "view") {
          if (target.checked) {
            viewSet.add(groupId);
          } else {
            viewSet.delete(groupId);
            postSet.delete(groupId); // Unchecking view automatically revokes post
          }
        } else if (permKind === "post") {
          if (target.checked) {
            postSet.add(groupId);
            viewSet.add(groupId); // Checking post automatically grants view
          } else {
            postSet.delete(groupId);
          }
        }

        member.viewGroups = Array.from(viewSet);
        member.postGroups = Array.from(postSet);
        saveLocalDb();
        if (isLiveMode) {
          await callGasApi("updateMemberPermissions", { member });
        }
        renderAll();
        return;
      }

      // 2. Super Admin Toggle
      if (target.dataset.toggleSuper) {
        const memberId = target.dataset.toggleSuper;
        const member = db.members.find((m) => m.userId === memberId);
        if (!member) return;

        if (!target.checked) {
          const superCount = db.members.filter((m) => m.isSuperAdmin).length;
          if (superCount <= 1) {
            target.checked = true;
            showToast("ต้องมีผู้ดูแลหลัก (Super Admin) อย่างน้อย 1 คนเสมอ");
            return;
          }
        }

        member.isSuperAdmin = target.checked;
        saveLocalDb();
        if (isLiveMode) {
          await callGasApi("updateMemberPermissions", { member });
        }
        renderAll();
        showToast(`อัปเดตสิทธิ์ผู้ดูแลหลักของ ${member.realName} แล้ว`);
        return;
      }

      // 3. Quick Hierarchy Preset Helper
      if (target.dataset.quickPreset) {
        const preset = target.value;
        if (!preset) return;
        const memberId = target.dataset.quickPreset;
        const member = db.members.find((m) => m.userId === memberId);
        if (!member) return;

        if (preset.startsWith("tier:")) {
          const maxRank = Number(preset.split(":")[1]);
          const nonTierViews = (member.viewGroups || []).filter((gid) => {
            const g = getGroupById(gid);
            return g && g.kind !== "tier";
          });
          const tierIdsUpToRank = db.groups
            .filter((g) => g.kind === "tier" && g.rank <= maxRank)
            .map((g) => g.id);

          const nextViews = new Set([...nonTierViews, ...tierIdsUpToRank]);
          // Ensure any postGroups remain viewable or clean up higher tiers
          member.postGroups = (member.postGroups || []).filter((gid) => nextViews.has(gid));
          member.viewGroups = Array.from(nextViews);
          showToast(`ตั้งสิทธิ์ดูตามลำดับขั้นให้ ${member.realName} แล้ว`);
        } else if (preset === "all_view") {
          member.viewGroups = db.groups.map((g) => g.id);
          showToast(`เปิดสิทธิ์เข้าดูทุกกลุ่มให้ ${member.realName} แล้ว`);
        } else if (preset === "clear_all") {
          member.viewGroups = [];
          member.postGroups = [];
          showToast(`ล้างสิทธิ์ของ ${member.realName} แล้ว`);
        }

        target.value = "";
        saveLocalDb();
        if (isLiveMode) {
          await callGasApi("updateMemberPermissions", { member });
        }
        renderAll();
      }
    });

    // Manage Groups & Default New Member Permission
    document.getElementById("defaultNewMemberGroupSelect").addEventListener("change", async (e) => {
      db.defaultNewMemberGroup = e.target.value;
      saveLocalDb();
      if (isLiveMode) {
        await callGasApi("saveConfig", { defaultNewMemberGroup: db.defaultNewMemberGroup });
      }
      showToast("บันทึกค่าเริ่มต้นสำหรับสมาชิกใหม่แล้ว");
    });

    document.getElementById("groupKindSelect").addEventListener("change", (e) => {
      document.getElementById("groupRankField").hidden = e.target.value !== "tier";
    });

    document.getElementById("btnOpenNewGroupModal").addEventListener("click", () => {
      document.getElementById("groupDialogTitle").textContent = "เพิ่มระดับ/กลุ่มสิทธิ์ใหม่";
      document.getElementById("groupIdInput").value = "";
      document.getElementById("groupNameInput").value = "";
      document.getElementById("groupKindSelect").value = "group";
      document.getElementById("groupRankField").hidden = true;
      const maxTierRank = Math.max(
        0,
        ...db.groups.filter((g) => g.kind === "tier").map((g) => g.rank || 0)
      );
      document.getElementById("groupRankInput").value = String(maxTierRank + 1);
      document.getElementById("groupFormDialog").showModal();
    });

    document.getElementById("groupsManageGrid").addEventListener("click", async (e) => {
      const editBtn = e.target.closest("[data-edit-group]");
      if (editBtn) {
        const g = getGroupById(editBtn.dataset.editGroup);
        if (!g) return;
        document.getElementById("groupDialogTitle").textContent = "แก้ไขระดับ/กลุ่มสิทธิ์";
        document.getElementById("groupIdInput").value = g.id;
        document.getElementById("groupNameInput").value = g.name;
        document.getElementById("groupKindSelect").value = g.kind;
        document.getElementById("groupRankField").hidden = g.kind !== "tier";
        document.getElementById("groupRankInput").value = String(g.rank || 1);
        document.getElementById("groupColorSelect").value = g.color;
        document.getElementById("groupFormDialog").showModal();
        return;
      }

      const delBtn = e.target.closest("[data-delete-group]");
      if (delBtn) {
        if (db.groups.length <= 1) {
          showToast("ต้องมีระดับ/กลุ่มสิทธิ์อย่างน้อย 1 รายการ");
          return;
        }
        const gid = delBtn.dataset.deleteGroup;
        db.groups = db.groups.filter((g) => g.id !== gid);
        db.members.forEach((m) => {
          m.viewGroups = (m.viewGroups || []).filter((id) => id !== gid);
          m.postGroups = (m.postGroups || []).filter((id) => id !== gid);
        });
        db.events = db.events
          .map((ev) => ({
            ...ev,
            groupIds: (ev.groupIds || []).filter((id) => id !== gid)
          }))
          .filter((ev) => ev.groupIds.length > 0);
        saveLocalDb();
        if (isLiveMode) {
          await callGasApi("deleteGroup", { groupId: gid });
        }
        renderAll();
        showToast("ลบกลุ่มสิทธิ์เรียบร้อย");
      }
    });

    document.getElementById("groupForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const existingId = document.getElementById("groupIdInput").value;
      const kind = document.getElementById("groupKindSelect").value;
      const rank = kind === "tier" ? Math.max(1, parseInt(document.getElementById("groupRankInput").value, 10) || 1) : 0;
      const groupObj = {
        id: existingId || `g_${Date.now()}`,
        name: document.getElementById("groupNameInput").value.trim(),
        kind,
        rank,
        color: document.getElementById("groupColorSelect").value
      };

      const idx = db.groups.findIndex((g) => g.id === groupObj.id);
      if (idx >= 0) {
        db.groups[idx] = groupObj;
      } else {
        db.groups.push(groupObj);
      }
      saveLocalDb();
      if (isLiveMode) {
        await callGasApi("saveGroup", { group: groupObj });
      }
      document.getElementById("groupFormDialog").close();
      renderAll();
      showToast("บันทึกระดับ/กลุ่มสิทธิ์เรียบร้อย");
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    bindEvents();
    initAuthentication();
  });
})();
