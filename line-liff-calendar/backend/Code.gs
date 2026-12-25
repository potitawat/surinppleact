/**
 * ============================================================================
 * LINE LIFF + LINE OA Bot Hybrid Backend (Google Apps Script + Google Sheets)
 * ============================================================================
 * ไฟล์เดียวทำหน้าที่ 2 อย่างพร้อมกัน (ใช้งานฟรี ไม่มีค่าเซิร์ฟเวอร์):
 *  1) API หลังบ้านสำหรับเว็บปฏิทิน LINE LIFF (ดึง/ลง/แก้ไขกิจกรรม & หน้า Settings ติ๊กสิทธิ์)
 *  2) Webhook สำหรับบอท LINE OA รับคำสั่งจาก Rich Menu แล้วตอบกลับเป็น Flex Message
 *     เฉพาะกิจกรรมที่ผู้กดปุ่มมีสิทธิ์เข้าดูเท่านั้น (Reply Message ฟรีไม่จำกัด)
 *
 * วิธีตั้งค่า Script Properties (ใน Apps Script > ตั้งค่าโปรเจกต์ > คุณสมบัติสคริปต์):
 *  - LINE_CHANNEL_ACCESS_TOKEN : Channel access token (long-lived) ของ LINE Messaging API
 *  - LIFF_URL                  : https://liff.line.me/2013420876-S47htA4K
 */

var THAI_MONTHS_SHORT_ = [
  "ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.",
  "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."
];

function doPost(e) {
  try {
    ensureSheetsInitialized_();
    var body = JSON.parse((e && e.postData && e.postData.contents) || "{}");

    // Route 1: LINE Messaging API Webhook (Rich Menu & Chat Bot commands)
    if (Array.isArray(body.events)) {
      handleLineWebhookEvents_(body.events);
      return jsonResponse_({ ok: true });
    }

    // Route 2: LINE LIFF Web App API
    var action = body.action;
    var accessToken = body.accessToken;
    if (!accessToken) {
      return jsonResponse_({ ok: false, error: "ไม่พบ LINE Access Token" });
    }

    var lineProfile = verifyLineProfile_(accessToken);
    if (!lineProfile || !lineProfile.userId) {
      return jsonResponse_({ ok: false, error: "ยืนยันตัวตนกับ LINE ไม่สำเร็จ หรือเซสชันหมดอายุ" });
    }

    var caller = getOrRegisterMember_(lineProfile.userId, lineProfile.displayName || "สมาชิก LINE");

    if (action === "bootstrap") {
      return jsonResponse_({ ok: true, data: buildBootstrapForCaller_(caller) });
    }

    if (action === "updateMyProfile") {
      updateMemberSelfProfile_(caller.userId, body.realName, body.department);
      return jsonResponse_({ ok: true, data: { updated: true } });
    }

    if (action === "saveEvent") {
      saveEventWithRbac_(caller, body.event);
      return jsonResponse_({ ok: true, data: { saved: true } });
    }

    if (action === "deleteEvent") {
      deleteEventWithRbac_(caller, body.eventId);
      return jsonResponse_({ ok: true, data: { deleted: true } });
    }

    // Actions below require Super Admin
    if (!caller.isSuperAdmin) {
      return jsonResponse_({ ok: false, error: "เฉพาะผู้ดูแลหลัก (Super Admin) เท่านั้นที่แก้ไขการตั้งค่าได้" });
    }

    if (action === "updateMemberPermissions") {
      updateMemberPermissionsByAdmin_(body.member);
      return jsonResponse_({ ok: true, data: { updated: true } });
    }

    if (action === "saveGroup") {
      saveGroupByAdmin_(body.group);
      return jsonResponse_({ ok: true, data: { saved: true } });
    }

    if (action === "deleteGroup") {
      deleteGroupByAdmin_(body.groupId);
      return jsonResponse_({ ok: true, data: { deleted: true } });
    }

    if (action === "saveConfig") {
      setConfigValue_("defaultNewMemberGroup", body.defaultNewMemberGroup || "");
      return jsonResponse_({ ok: true, data: { saved: true } });
    }

    return jsonResponse_({ ok: false, error: "ไม่รู้จักคำสั่ง: " + action });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

// ============================================================================
// LINE BOT WEBHOOK & FLEX MESSAGE BUILDERS (FREE REPLY API)
// ============================================================================
function handleLineWebhookEvents_(events) {
  var props = PropertiesService.getScriptProperties();
  var channelToken = props.getProperty("LINE_CHANNEL_ACCESS_TOKEN") || "";
  var liffUrl = props.getProperty("LIFF_URL") || "https://liff.line.me/2013420876-S47htA4K";
  if (!channelToken) return;

  events.forEach(function(ev) {
    if (!ev || !ev.replyToken) return;
    if (ev.type !== "message" || !ev.message || ev.message.type !== "text") return;

    var userId = ev.source && ev.source.userId ? ev.source.userId : "";
    if (!userId) return;

    var text = String(ev.message.text || "").trim();
    var displayName = fetchLineBotUserDisplayName_(userId, channelToken) || "สมาชิก LINE";
    var member = getOrRegisterMember_(userId, displayName);

    var messages = routeBotCommand_(text, member, liffUrl);
    if (messages && messages.length > 0) {
      replyLineMessage_(ev.replyToken, messages, channelToken);
    }
  });
}

function routeBotCommand_(text, member, liffUrl) {
  var lower = text.toLowerCase();
  var groups = getAllGroups_();
  var groupsMap = {};
  groups.forEach(function(g) { groupsMap[g.id] = g; });

  var today = new Date();
  var todayIso = toIsoDateGas_(today);
  var lastUpdatedIso = getConfigValue_("lastUpdatedAt", "");
  var lastUpdatedText = formatThaiDateTimeGas_(lastUpdatedIso);

  // ปุ่มที่ 1: กิจกรรมเดือนนี้ (ส่งทั้งข้อความสรุป + การ์ดพร้อมปุ่มเปิดปฏิทิน + แจ้งเวลาอัปเดตล่าสุด)
  if (lower.indexOf("เดือนนี้") !== -1 || lower.indexOf("ปฏิทิน") !== -1) {
    var monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
    var monthEnd = new Date(today.getFullYear(), today.getMonth() + 1, 0);
    var startIso = toIsoDateGas_(monthStart);
    var endIso = toIsoDateGas_(monthEnd);
    var monthLabel = (THAI_MONTHS_SHORT_[today.getMonth()] || "") + " " + (today.getFullYear() + 543);
    var monthEvs = getVisibleEventsInRange_(member, startIso, endIso);

    var textMsg = buildMonthSummaryTextMessage_(monthLabel, lastUpdatedText, monthEvs, groupsMap);
    var flexMsg = buildMonthCalendarFlexMessage_(monthLabel, lastUpdatedText, monthEvs, groupsMap, liffUrl);
    return [textMsg, flexMsg];
  }

  // ปุ่มที่ 2: เพิ่มกิจกรรม (เช็กสิทธิ์ผ่าน LINE userId)
  if (lower.indexOf("เพิ่มกิจกรรม") !== -1 || lower.indexOf("ลงกิจกรรม") !== -1) {
    var canAdd = member.isSuperAdmin || (member.postGroups && member.postGroups.length > 0);
    if (!canAdd) {
      return [{
        type: "text",
        text: "บัญชี LINE ของคุณ (" + (member.realName || member.lineName) + ") ยังไม่มีสิทธิ์เพิ่มกิจกรรมครับ (เข้าดูได้อย่างเดียว)\nกรุณาติดต่อผู้ดูแลระบบเพื่อเปิดสิทธิ์"
      }];
    }
    return [buildActionLaunchFlex_("เพิ่มกิจกรรมใหม่", "บัญชี LINE ของคุณผ่านการยืนยันสิทธิ์แล้ว กดปุ่มด้านล่างเพื่อเปิดฟอร์มลงกิจกรรม", "เปิดฟอร์มเพิ่มกิจกรรม", liffUrl + "?mode=add", "#06C755", member.isSuperAdmin ? liffUrl + "?mode=settings" : "")];
  }

  // ปุ่มที่ 3: แก้ไขกิจกรรม (เช็กสิทธิ์ผ่าน LINE userId)
  if (lower.indexOf("แก้ไขกิจกรรม") !== -1 || lower.indexOf("แก้กิจกรรม") !== -1) {
    var canEdit = member.isSuperAdmin || (member.postGroups && member.postGroups.length > 0);
    if (!canEdit) {
      return [{
        type: "text",
        text: "บัญชี LINE ของคุณ (" + (member.realName || member.lineName) + ") ยังไม่มีสิทธิ์แก้ไขกิจกรรมครับ (เข้าดูได้อย่างเดียว)\nกรุณาติดต่อผู้ดูแลระบบเพื่อเปิดสิทธิ์"
      }];
    }
    return [buildActionLaunchFlex_("แก้ไข / ลบกิจกรรม", "บัญชี LINE ของคุณผ่านการยืนยันสิทธิ์แล้ว กดปุ่มด้านล่างเพื่อเลือกกิจกรรมที่ต้องการแก้ไข", "เลือกกิจกรรมเพื่อแก้ไข", liffUrl + "?mode=edit", "#D97706", member.isSuperAdmin ? liffUrl + "?mode=settings" : "")];
  }

  if (lower.indexOf("วันนี้") !== -1) {
    var todayEvs = getVisibleEventsInRange_(member, todayIso, todayIso);
    return [buildEventsFlexMessage_("กิจกรรมวันนี้", "อัปเดตล่าสุด: " + lastUpdatedText, todayEvs, groupsMap, liffUrl)];
  }

  if (lower.indexOf("สัปดาห์") !== -1 || lower.indexOf("อาทิตย์") !== -1 || lower.indexOf("เร็วๆ") !== -1) {
    var next7 = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 7);
    var end7Iso = toIsoDateGas_(next7);
    var weekEvs = getVisibleEventsInRange_(member, todayIso, end7Iso);
    return [buildEventsFlexMessage_("กิจกรรม 7 วันข้างหน้า", "อัปเดตล่าสุด: " + lastUpdatedText, weekEvs, groupsMap, liffUrl)];
  }

  if (lower.indexOf("สิทธิ์") !== -1 || lower.indexOf("โปรไฟล์") !== -1) {
    return [buildMyPermissionFlex_(member, groupsMap, liffUrl)];
  }

  if (lower.indexOf("เมนู") !== -1 || lower.indexOf("วิธีใช้") !== -1 || lower === "help") {
    return [buildQuickHelpMessage_(member, liffUrl)];
  }

  // Ignore unrelated casual chat messages so the bot is never annoying in group chats
  return [];
}

function buildMonthSummaryTextMessage_(monthLabel, lastUpdatedText, events, groupsMap) {
  var lines = [
    "📅 กิจกรรมเดือน " + monthLabel + " (" + events.length + " รายการ)",
    "🕒 อัปเดตล่าสุด: " + lastUpdatedText,
    "────────────────"
  ];

  if (events.length === 0) {
    lines.push("ยังไม่มีกิจกรรมในเดือนนี้ตามระดับสิทธิ์ของคุณ");
  } else {
    events.slice(0, 20).forEach(function(ev, idx) {
      var timeStr = ev.allDay
        ? "ตลอดวัน"
        : (ev.startTime || "") + (ev.endTime ? "-" + ev.endTime : "") + " น.";
      var groupNames = ev.groupIds
        .map(function(gid) { return groupsMap[gid] ? groupsMap[gid].name : ""; })
        .filter(Boolean)
        .join(", ");
      var row = (idx + 1) + ". " + formatThaiShortDate_(ev.date) + " (" + timeStr + ") — " + ev.title;
      if (ev.location) row += " [" + ev.location + "]";
      if (groupNames) row += " {" + groupNames + "}";
      lines.push(row);
    });
    if (events.length > 20) {
      lines.push("...และอีก " + (events.length - 20) + " รายการ (กดดูในปฏิทินด้านล่าง)");
    }
  }

  return {
    type: "text",
    text: lines.join("\n")
  };
}

function buildMonthCalendarFlexMessage_(monthLabel, lastUpdatedText, events, groupsMap, liffUrl) {
  return {
    type: "flex",
    altText: "เปิดปฏิทินเดือน " + monthLabel + " (อัปเดตล่าสุด: " + lastUpdatedText + ")",
    contents: {
      type: "bubble",
      size: "kilo",
      header: {
        type: "box",
        layout: "vertical",
        backgroundColor: "#06C755",
        contents: [
          { type: "text", text: "ปฏิทินกิจกรรมเดือน " + monthLabel, color: "#FFFFFF", weight: "bold", size: "md" },
          { type: "text", text: "อัปเดตล่าสุด: " + lastUpdatedText, color: "#E6FFF0", size: "xs", margin: "xs", wrap: true }
        ]
      },
      body: {
        type: "box",
        layout: "vertical",
        spacing: "sm",
        contents: [
          {
            type: "text",
            text: "พบ " + events.length + " กิจกรรมในเดือนนี้ตามสิทธิ์ของคุณ สามารถกดปุ่มด้านล่างเพื่อดูแบบตารางปฏิทิน 30 วันได้ทันที",
            size: "sm",
            color: "#333333",
            wrap: true
          }
        ]
      },
      footer: {
        type: "box",
        layout: "vertical",
        contents: [
          {
            type: "button",
            style: "primary",
            color: "#06C755",
            height: "sm",
            action: { type: "uri", label: "เปิดดูแบบปฏิทิน (30 วัน)", uri: liffUrl }
          }
        ]
      }
    }
  };
}

function buildActionLaunchFlex_(title, desc, btnLabel, uri, accentColor, settingsUri) {
  var footerButtons = [
    {
      type: "button",
      style: "primary",
      color: accentColor || "#06C755",
      height: "sm",
      action: { type: "uri", label: btnLabel, uri: uri }
    }
  ];

  if (settingsUri) {
    footerButtons.push({
      type: "button",
      style: "secondary",
      height: "sm",
      margin: "sm",
      action: { type: "uri", label: "ตั้งค่าสิทธิ์สมาชิก (Super Admin)", uri: settingsUri }
    });
  }

  return {
    type: "flex",
    altText: title,
    contents: {
      type: "bubble",
      size: "kilo",
      header: {
        type: "box",
        layout: "vertical",
        backgroundColor: accentColor || "#06C755",
        contents: [
          { type: "text", text: title, color: "#FFFFFF", weight: "bold", size: "md" }
        ]
      },
      body: {
        type: "box",
        layout: "vertical",
        contents: [
          { type: "text", text: desc, size: "sm", color: "#333333", wrap: true }
        ]
      },
      footer: {
        type: "box",
        layout: "vertical",
        contents: footerButtons
      }
    }
  };
}

function formatThaiDateTimeGas_(isoDateTime) {
  if (!isoDateTime) return "ยังไม่มีการแก้ไข";
  var d = new Date(isoDateTime);
  if (isNaN(d.getTime())) return String(isoDateTime);
  var tz = Session.getScriptTimeZone();
  var day = Number(Utilities.formatDate(d, tz, "d"));
  var monthIdx = Number(Utilities.formatDate(d, tz, "M")) - 1;
  var year = Number(Utilities.formatDate(d, tz, "yyyy")) + 543;
  var hm = Utilities.formatDate(d, tz, "HH:mm");
  return day + " " + (THAI_MONTHS_SHORT_[monthIdx] || "") + " " + year + " เวลา " + hm + " น.";
}

function getVisibleEventsInRange_(member, startIso, endIso) {
  var allEvents = getAllEvents_();
  return allEvents
    .filter(function(ev) {
      var evEnd = ev.endDate && ev.endDate >= ev.date ? ev.endDate : ev.date;
      var overlaps = ev.date <= endIso && evEnd >= startIso;
      if (!overlaps) return false;
      if (member.isSuperAdmin) return true;
      return ev.groupIds.some(function(gid) {
        return member.viewGroups.indexOf(gid) !== -1;
      });
    })
    .sort(function(a, b) {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      return (a.startTime || "").localeCompare(b.startTime || "");
    });
}

function buildEventsFlexMessage_(heading, rangeSubtitle, events, groupsMap, liffUrl) {
  var quickReply = buildDefaultQuickReply_();

  if (!events || events.length === 0) {
    return {
      type: "flex",
      altText: heading + " — ไม่มีกิจกรรม",
      quickReply: quickReply,
      contents: {
        type: "bubble",
        size: "kilo",
        header: {
          type: "box",
          layout: "vertical",
          backgroundColor: "#06C755",
          contents: [
            { type: "text", text: heading, weight: "bold", color: "#FFFFFF", size: "md" },
            { type: "text", text: rangeSubtitle, color: "#E6FFF0", size: "xs", margin: "xs" }
          ]
        },
        body: {
          type: "box",
          layout: "vertical",
          contents: [
            { type: "text", text: "ไม่มีกิจกรรมในช่วงเวลานี้ตามระดับสิทธิ์ของคุณ", wrap: true, size: "sm", color: "#555555" }
          ]
        },
        footer: {
          type: "box",
          layout: "vertical",
          contents: [
            {
              type: "button",
              style: "primary",
              color: "#06C755",
              height: "sm",
              action: { type: "uri", label: "เปิดปฏิทินทั้งเดือน", uri: liffUrl }
            }
          ]
        }
      }
    };
  }

  // Up to 10 bubbles in a Flex Carousel
  var bubbles = events.slice(0, 10).map(function(ev) {
    var primaryGroup = groupsMap[ev.groupIds[0]] || { name: "ทั่วไป", color: "#06C755" };
    var groupNames = ev.groupIds
      .map(function(gid) { return groupsMap[gid] ? groupsMap[gid].name : ""; })
      .filter(Boolean)
      .join(", ");

    var timeText = ev.allDay
      ? "ตลอดทั้งวัน"
      : (ev.startTime || "-") + (ev.endTime ? " - " + ev.endTime : "") + " น.";

    var dateText = ev.endDate && ev.endDate !== ev.date
      ? formatThaiShortDate_(ev.date) + " - " + formatThaiShortDate_(ev.endDate)
      : formatThaiShortDate_(ev.date);

    var bodyContents = [
      { type: "text", text: ev.title, weight: "bold", size: "md", wrap: true, color: "#1A1A1A" },
      {
        type: "box",
        layout: "baseline",
        margin: "md",
        spacing: "sm",
        contents: [
          { type: "text", text: "วันที่", color: "#888888", size: "xs", flex: 2 },
          { type: "text", text: dateText, color: "#333333", size: "xs", flex: 5, wrap: true }
        ]
      },
      {
        type: "box",
        layout: "baseline",
        margin: "xs",
        spacing: "sm",
        contents: [
          { type: "text", text: "เวลา", color: "#888888", size: "xs", flex: 2 },
          { type: "text", text: timeText, color: "#333333", size: "xs", flex: 5, wrap: true }
        ]
      }
    ];

    if (ev.location) {
      bodyContents.push({
        type: "box",
        layout: "baseline",
        margin: "xs",
        spacing: "sm",
        contents: [
          { type: "text", text: "สถานที่", color: "#888888", size: "xs", flex: 2 },
          { type: "text", text: ev.location, color: "#333333", size: "xs", flex: 5, wrap: true }
        ]
      });
    }

    if (ev.description) {
      bodyContents.push({
        type: "text",
        text: ev.description,
        size: "xs",
        color: "#666666",
        wrap: true,
        margin: "md",
        maxLines: 3
      });
    }

    return {
      type: "bubble",
      size: "kilo",
      header: {
        type: "box",
        layout: "vertical",
        backgroundColor: primaryGroup.color || "#06C755",
        paddingAll: "12px",
        contents: [
          { type: "text", text: groupNames || primaryGroup.name, color: "#FFFFFF", size: "xs", weight: "bold", wrap: true }
        ]
      },
      body: {
        type: "box",
        layout: "vertical",
        contents: bodyContents
      },
      footer: {
        type: "box",
        layout: "vertical",
        contents: [
          {
            type: "button",
            style: "secondary",
            height: "sm",
            action: { type: "uri", label: "ดูในปฏิทินเต็ม", uri: liffUrl }
          }
        ]
      }
    };
  });

  return {
    type: "flex",
    altText: heading + " (" + events.length + " กิจกรรม)",
    quickReply: quickReply,
    contents: {
      type: "carousel",
      contents: bubbles
    }
  };
}

function buildMyPermissionFlex_(member, groupsMap, liffUrl) {
  var viewNames = member.isSuperAdmin
    ? "ทุกกลุ่ม (Super Admin)"
    : (member.viewGroups || []).map(function(id) { return groupsMap[id] ? groupsMap[id].name : ""; }).filter(Boolean).join(", ") || "รออนุมัติสิทธิ์";

  var postNames = member.isSuperAdmin
    ? "ทุกกลุ่ม (Super Admin)"
    : (member.postGroups || []).map(function(id) { return groupsMap[id] ? groupsMap[id].name : ""; }).filter(Boolean).join(", ") || "ไม่มี (เข้าดูอย่างเดียว)";

  var footerButtons = [
    {
      type: "button",
      style: "primary",
      color: "#06C755",
      height: "sm",
      action: { type: "uri", label: "เปิดปฏิทินกิจกรรม", uri: liffUrl }
    }
  ];

  if (member.isSuperAdmin || (member.postGroups && member.postGroups.length > 0)) {
    footerButtons.push({
      type: "button",
      style: "secondary",
      height: "sm",
      margin: "sm",
      action: { type: "uri", label: "+ ลงกิจกรรมใหม่", uri: liffUrl + "?mode=add" }
    });
  }

  return {
    type: "flex",
    altText: "สิทธิ์การใช้งานของ " + member.realName,
    quickReply: buildDefaultQuickReply_(),
    contents: {
      type: "bubble",
      size: "kilo",
      header: {
        type: "box",
        layout: "vertical",
        backgroundColor: "#143326",
        contents: [
          { type: "text", text: "สิทธิ์การใช้งานของคุณ", color: "#80F0A8", size: "xs", weight: "bold" },
          { type: "text", text: member.realName || member.lineName, color: "#FFFFFF", size: "md", weight: "bold", margin: "xs" }
        ]
      },
      body: {
        type: "box",
        layout: "vertical",
        spacing: "sm",
        contents: [
          { type: "text", text: "สิทธิ์เข้าดูปฏิทิน:", size: "xs", color: "#888888", weight: "bold" },
          { type: "text", text: viewNames, size: "sm", wrap: true, color: "#222222" },
          { type: "text", text: "สิทธิ์ลงกิจกรรม (Admin):", size: "xs", color: "#888888", weight: "bold", margin: "sm" },
          { type: "text", text: postNames, size: "sm", wrap: true, color: "#222222" }
        ]
      },
      footer: {
        type: "box",
        layout: "vertical",
        contents: footerButtons
      }
    }
  };
}

function buildQuickHelpMessage_(member, liffUrl) {
  return {
    type: "text",
    text: "สวัสดีครับคุณ " + (member.realName || member.lineName) + "\nเลือกกดคำสั่งด้านล่างเพื่อเช็กตารางกิจกรรมตามสิทธิ์ของคุณได้ทันที หรือเปิดดูปฏิทินเต็มได้ที่:\n" + liffUrl,
    quickReply: buildDefaultQuickReply_()
  };
}

function buildDefaultQuickReply_() {
  return {
    items: [
      { type: "action", action: { type: "message", label: "กิจกรรมวันนี้", text: "กิจกรรมวันนี้" } },
      { type: "action", action: { type: "message", label: "สัปดาห์นี้", text: "กิจกรรมสัปดาห์นี้" } },
      { type: "action", action: { type: "message", label: "เดือนนี้", text: "กิจกรรมเดือนนี้" } },
      { type: "action", action: { type: "message", label: "สิทธิ์ของฉัน", text: "สิทธิ์ของฉัน" } }
    ]
  };
}

function replyLineMessage_(replyToken, messages, channelToken) {
  UrlFetchApp.fetch("https://api.line.me/v2/bot/message/reply", {
    method: "post",
    contentType: "application/json",
    headers: { Authorization: "Bearer " + channelToken },
    payload: JSON.stringify({
      replyToken: replyToken,
      messages: messages
    }),
    muteHttpExceptions: true
  });
}

function fetchLineBotUserDisplayName_(userId, channelToken) {
  try {
    var resp = UrlFetchApp.fetch("https://api.line.me/v2/bot/profile/" + encodeURIComponent(userId), {
      method: "get",
      headers: { Authorization: "Bearer " + channelToken },
      muteHttpExceptions: true
    });
    if (resp.getResponseCode() === 200) {
      var data = JSON.parse(resp.getContentText());
      return data.displayName || "";
    }
  } catch (_) {}
  return "";
}

function toIsoDateGas_(d) {
  return Utilities.formatDate(d, Session.getScriptTimeZone(), "yyyy-MM-dd");
}

function formatThaiShortDate_(iso) {
  if (!iso) return "-";
  var parts = String(iso).split("-");
  if (parts.length !== 3) return iso;
  var y = Number(parts[0]) + 543;
  var m = Number(parts[1]) - 1;
  var d = Number(parts[2]);
  return d + " " + (THAI_MONTHS_SHORT_[m] || "") + " " + y;
}

// ============================================================================
// LIFF AUTH & GOOGLE SHEETS DATA LAYER
// ============================================================================
function verifyLineProfile_(accessToken) {
  var resp = UrlFetchApp.fetch("https://api.line.me/v2/profile", {
    method: "get",
    headers: { Authorization: "Bearer " + accessToken },
    muteHttpExceptions: true
  });
  if (resp.getResponseCode() !== 200) {
    return null;
  }
  return JSON.parse(resp.getContentText());
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function ensureSheetsInitialized_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();

  var groupsSheet = ss.getSheetByName("Groups");
  if (!groupsSheet) {
    groupsSheet = ss.insertSheet("Groups");
    groupsSheet.appendRow(["id", "name", "kind", "rank", "color"]);
    var seedGroups = [
      ["g_public", "ส่วนกลาง (ทุกคน)", "tier", 1, "#06C755"],
      ["g_lv1", "ระดับ 1 - เจ้าหน้าที่", "tier", 2, "#0284C7"],
      ["g_lv2", "ระดับ 2 - หัวหน้าชุด", "tier", 3, "#2563EB"],
      ["g_lv3", "ระดับ 3 - ผู้จัดการ", "tier", 4, "#D97706"],
      ["g_lv4", "ระดับ 4 - ผู้บริหาร", "tier", 5, "#E11D48"],
      ["g_sales", "ฝ่ายขายและการตลาด", "group", 0, "#EA580C"],
      ["g_hr", "ฝ่ายบุคคลและธุรการ", "group", 0, "#0D9488"]
    ];
    seedGroups.forEach(function(r) { groupsSheet.appendRow(r); });
  }

  var membersSheet = ss.getSheetByName("Members");
  if (!membersSheet) {
    membersSheet = ss.insertSheet("Members");
    membersSheet.appendRow([
      "userId", "lineName", "realName", "department", "avatarColor",
      "isSuperAdmin", "viewGroupsJson", "postGroupsJson", "createdAt"
    ]);
  }

  var eventsSheet = ss.getSheetByName("Events");
  if (!eventsSheet) {
    eventsSheet = ss.insertSheet("Events");
    eventsSheet.appendRow([
      "id", "title", "date", "endDate", "startTime", "endTime",
      "allDay", "location", "description", "groupIdsJson", "createdBy", "createdByName"
    ]);
  }

  var configSheet = ss.getSheetByName("Config");
  if (!configSheet) {
    configSheet = ss.insertSheet("Config");
    configSheet.appendRow(["key", "value"]);
    configSheet.appendRow(["defaultNewMemberGroup", "g_public"]);
  }
}

function getAllGroups_() {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Groups");
  var rows = sheet.getDataRange().getValues();
  var list = [];
  for (var i = 1; i < rows.length; i++) {
    if (!rows[i][0]) continue;
    list.push({
      id: String(rows[i][0]),
      name: String(rows[i][1]),
      kind: String(rows[i][2] || "group"),
      rank: Number(rows[i][3] || 0),
      color: String(rows[i][4] || "#06C755")
    });
  }
  return list;
}

function getAllMembers_() {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Members");
  var rows = sheet.getDataRange().getValues();
  var list = [];
  for (var i = 1; i < rows.length; i++) {
    if (!rows[i][0]) continue;
    list.push({
      userId: String(rows[i][0]),
      lineName: String(rows[i][1]),
      realName: String(rows[i][2]),
      department: String(rows[i][3] || ""),
      avatarColor: String(rows[i][4] || "#06C755"),
      isSuperAdmin: rows[i][5] === true || String(rows[i][5]).toLowerCase() === "true",
      viewGroups: safeJsonArray_(rows[i][6]),
      postGroups: safeJsonArray_(rows[i][7])
    });
  }
  return list;
}

function getAllEvents_() {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Events");
  var rows = sheet.getDataRange().getValues();
  var list = [];
  for (var i = 1; i < rows.length; i++) {
    if (!rows[i][0]) continue;
    list.push({
      id: String(rows[i][0]),
      title: String(rows[i][1]),
      date: formatSheetDate_(rows[i][2]),
      endDate: formatSheetDate_(rows[i][3]),
      startTime: String(rows[i][4] || ""),
      endTime: String(rows[i][5] || ""),
      allDay: rows[i][6] === true || String(rows[i][6]).toLowerCase() === "true",
      location: String(rows[i][7] || ""),
      description: String(rows[i][8] || ""),
      groupIds: safeJsonArray_(rows[i][9]),
      createdBy: String(rows[i][10] || ""),
      createdByName: String(rows[i][11] || "")
    });
  }
  return list;
}

function formatSheetDate_(val) {
  if (!val) return "";
  if (Object.prototype.toString.call(val) === "[object Date]") {
    return Utilities.formatDate(val, Session.getScriptTimeZone(), "yyyy-MM-dd");
  }
  return String(val);
}

function safeJsonArray_(raw) {
  try {
    var parsed = JSON.parse(raw || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch (_) {
    return [];
  }
}

function getConfigValue_(key, fallback) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Config");
  var rows = sheet.getDataRange().getValues();
  for (var i = 1; i < rows.length; i++) {
    if (String(rows[i][0]) === key) return String(rows[i][1] || "");
  }
  return fallback;
}

function setConfigValue_(key, val) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Config");
  var rows = sheet.getDataRange().getValues();
  for (var i = 1; i < rows.length; i++) {
    if (String(rows[i][0]) === key) {
      sheet.getRange(i + 1, 2).setValue(val);
      return;
    }
  }
  sheet.appendRow([key, val]);
}

function getOrRegisterMember_(userId, displayName) {
  var members = getAllMembers_();
  for (var i = 0; i < members.length; i++) {
    if (members[i].userId === userId) {
      return members[i];
    }
  }

  // First member automatically becomes Super Admin
  var isFirstUser = members.length === 0;
  var groups = getAllGroups_();
  var defaultGroup = getConfigValue_("defaultNewMemberGroup", "g_public");
  var viewGroups = isFirstUser
    ? groups.map(function(g) { return g.id; })
    : (defaultGroup ? [defaultGroup] : []);
  var postGroups = isFirstUser
    ? groups.map(function(g) { return g.id; })
    : [];

  var newMember = {
    userId: userId,
    lineName: displayName,
    realName: displayName,
    department: "",
    avatarColor: isFirstUser ? "#06C755" : "#0284C7",
    isSuperAdmin: isFirstUser,
    viewGroups: viewGroups,
    postGroups: postGroups
  };

  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Members");
  sheet.appendRow([
    newMember.userId,
    newMember.lineName,
    newMember.realName,
    newMember.department,
    newMember.avatarColor,
    newMember.isSuperAdmin,
    JSON.stringify(newMember.viewGroups),
    JSON.stringify(newMember.postGroups),
    new Date().toISOString()
  ]);

  return newMember;
}

function buildBootstrapForCaller_(caller) {
  var groups = getAllGroups_();
  var allEvents = getAllEvents_();
  var visibleEvents = caller.isSuperAdmin
    ? allEvents
    : allEvents.filter(function(ev) {
        return ev.groupIds.some(function(gid) {
          return caller.viewGroups.indexOf(gid) !== -1;
        });
      });

  var members = caller.isSuperAdmin ? getAllMembers_() : [caller];

  return {
    defaultNewMemberGroup: getConfigValue_("defaultNewMemberGroup", "g_public"),
    lastUpdatedAt: getConfigValue_("lastUpdatedAt", ""),
    groups: groups,
    members: members,
    events: visibleEvents
  };
}

function updateMemberSelfProfile_(userId, realName, department) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Members");
  var rows = sheet.getDataRange().getValues();
  for (var i = 1; i < rows.length; i++) {
    if (String(rows[i][0]) === userId) {
      if (realName) sheet.getRange(i + 1, 3).setValue(String(realName));
      sheet.getRange(i + 1, 4).setValue(String(department || ""));
      return;
    }
  }
}

function saveEventWithRbac_(caller, ev) {
  if (!ev || !ev.id || !ev.title || !ev.date) {
    throw new Error("ข้อมูลกิจกรรมไม่ครบถ้วน");
  }
  var targetGroups = Array.isArray(ev.groupIds) ? ev.groupIds : [];
  if (targetGroups.length === 0) {
    throw new Error("กรุณาระบุกลุ่มสิทธิ์ของกิจกรรมอย่างน้อย 1 กลุ่ม");
  }

  if (!caller.isSuperAdmin) {
    var unauthorized = targetGroups.some(function(gid) {
      return caller.postGroups.indexOf(gid) === -1;
    });
    if (unauthorized) {
      throw new Error("คุณไม่มีสิทธิ์ลงกิจกรรมในระดับ/กลุ่มที่เลือก");
    }
  }

  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Events");
  var rows = sheet.getDataRange().getValues();
  var rowValues = [
    String(ev.id),
    String(ev.title),
    String(ev.date),
    String(ev.endDate || ev.date),
    String(ev.startTime || ""),
    String(ev.endTime || ""),
    Boolean(ev.allDay),
    String(ev.location || ""),
    String(ev.description || ""),
    JSON.stringify(targetGroups),
    caller.userId,
    caller.realName
  ];

  var updated = false;
  for (var i = 1; i < rows.length; i++) {
    if (String(rows[i][0]) === String(ev.id)) {
      sheet.getRange(i + 1, 1, 1, rowValues.length).setValues([rowValues]);
      updated = true;
      break;
    }
  }
  if (!updated) {
    sheet.appendRow(rowValues);
  }
  setConfigValue_("lastUpdatedAt", new Date().toISOString());
}

function deleteEventWithRbac_(caller, eventId) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Events");
  var rows = sheet.getDataRange().getValues();
  for (var i = 1; i < rows.length; i++) {
    if (String(rows[i][0]) === String(eventId)) {
      var groupIds = safeJsonArray_(rows[i][9]);
      var canDelete = caller.isSuperAdmin || groupIds.some(function(gid) {
        return caller.postGroups.indexOf(gid) !== -1;
      });
      if (!canDelete) {
        throw new Error("คุณไม่มีสิทธิ์ลบกิจกรรมนี้");
      }
      sheet.deleteRow(i + 1);
      setConfigValue_("lastUpdatedAt", new Date().toISOString());
      return;
    }
  }
}

function updateMemberPermissionsByAdmin_(member) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Members");
  var rows = sheet.getDataRange().getValues();
  for (var i = 1; i < rows.length; i++) {
    if (String(rows[i][0]) === String(member.userId)) {
      sheet.getRange(i + 1, 6).setValue(Boolean(member.isSuperAdmin));
      sheet.getRange(i + 1, 7).setValue(JSON.stringify(member.viewGroups || []));
      sheet.getRange(i + 1, 8).setValue(JSON.stringify(member.postGroups || []));
      return;
    }
  }
}

function saveGroupByAdmin_(group) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Groups");
  var rows = sheet.getDataRange().getValues();
  var rowValues = [
    String(group.id),
    String(group.name),
    String(group.kind || "group"),
    Number(group.rank || 0),
    String(group.color || "#06C755")
  ];
  for (var i = 1; i < rows.length; i++) {
    if (String(rows[i][0]) === String(group.id)) {
      sheet.getRange(i + 1, 1, 1, rowValues.length).setValues([rowValues]);
      return;
    }
  }
  sheet.appendRow(rowValues);
}

function deleteGroupByAdmin_(groupId) {
  var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("Groups");
  var rows = sheet.getDataRange().getValues();
  for (var i = 1; i < rows.length; i++) {
    if (String(rows[i][0]) === String(groupId)) {
      sheet.deleteRow(i + 1);
      return;
    }
  }
}
