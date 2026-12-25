/**
 * ============================================================================
 * LINE LIFF Activity Calendar — Low-Code Backend (Google Apps Script + Sheets)
 * ============================================================================
 * วิธีติดตั้ง:
 * 1. สร้างไฟล์ Google Sheets ใหม่ 1 ไฟล์
 * 2. ไปที่เมนู ส่วนขยาย (Extensions) > Apps Script
 * 3. วางโค้ดไฟล์นี้ทั้งหมดลงใน Code.gs แล้วกด บันทึก
 * 4. กด การทำให้ใช้งานได้ (Deploy) > รายการใหม่ (New deployment)
 *    - ประเภท: เว็บแอป (Web app)
 *    - ดำเนินการในฐานะ (Execute as): ฉัน (Me)
 *    - ผู้ที่มีสิทธิ์เข้าถึง (Who has access): ทุกคน (Anyone)
 * 5. คัดลอก URL ที่ลงท้ายด้วย /exec ไปวางในไฟล์ config.js ช่อง GAS_API_URL
 *
 * หมายเหตุความปลอดภัย:
 * - ระบบตรวจสอบ Access Token กับเซิร์ฟเวอร์ LINE (https://api.line.me/v2/profile) ทุกครั้ง
 * - คนแรกที่ล็อกอินผ่าน LINE เข้ามาในระบบ จะได้สิทธิ์ผู้ดูแลหลัก (Super Admin) อัตโนมัติ
 */

function doPost(e) {
  try {
    ensureSheetsInitialized_();
    var body = JSON.parse(e.postData.contents || "{}");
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

// ==================== SHEET INITIALIZATION ====================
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

// ==================== AUTH & RBAC HELPERS ====================
function getOrRegisterMember_(userId, displayName) {
  var members = getAllMembers_();
  for (var i = 0; i < members.length; i++) {
    if (members[i].userId === userId) {
      return members[i];
    }
  }

  // First member in the spreadsheet automatically becomes Super Admin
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

  // Non-admin members only see their own member record; Super Admin sees all members for Settings
  var members = caller.isSuperAdmin ? getAllMembers_() : [caller];

  return {
    defaultNewMemberGroup: getConfigValue_("defaultNewMemberGroup", "g_public"),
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

  for (var i = 1; i < rows.length; i++) {
    if (String(rows[i][0]) === String(ev.id)) {
      sheet.getRange(i + 1, 1, 1, rowValues.length).setValues([rowValues]);
      return;
    }
  }
  sheet.appendRow(rowValues);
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
