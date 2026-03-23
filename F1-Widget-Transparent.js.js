// F1 Widget - Scriptable - Debug version
var w = new ListWidget();
w.backgroundColor = new Color("#0a0a0a", 1.0);

try {
  var FAM = config.widgetFamily || "systemMedium";

  // Test basic rendering first
  var RED = new Color("#e10600", 1.0);
  var WHITE = new Color("#ffffff", 1.0);
  var G2 = new Color("#888888", 1.0);

  var NOW = new Date();

  // Minimal schedule - just next 3 races
  var RACES = [
    {round:3,  name:"Japanese GP",  gp:"Japan",   country:"JPN", sprint:false, sessions:[["FP1","2026-03-27T03:30:00Z"],["FP2","2026-03-27T07:00:00Z"],["FP3","2026-03-28T03:30:00Z"],["Qualifying","2026-03-28T07:00:00Z"],["Race","2026-03-29T05:00:00Z"]]},
    {round:6,  name:"Miami GP",     gp:"Miami",   country:"USA", sprint:true,  sessions:[["FP1","2026-05-01T16:30:00Z"],["Sprint Quali","2026-05-01T20:30:00Z"],["Sprint Race","2026-05-02T16:00:00Z"],["Qualifying","2026-05-02T20:00:00Z"],["Race","2026-05-03T19:55:00Z"]]},
    {round:7,  name:"Canadian GP",  gp:"Canada",  country:"CAN", sprint:true,  sessions:[["FP1","2026-05-22T17:30:00Z"],["Sprint Quali","2026-05-22T21:30:00Z"],["Sprint Race","2026-05-23T16:30:00Z"],["Qualifying","2026-05-23T20:00:00Z"],["Race","2026-05-24T18:00:00Z"]]},
    {round:8,  name:"Monaco GP",    gp:"Monaco",  country:"MON", sprint:false, sessions:[["FP1","2026-06-05T11:30:00Z"],["FP2","2026-06-05T15:00:00Z"],["FP3","2026-06-07T10:30:00Z"],["Qualifying","2026-06-07T14:00:00Z"],["Race","2026-06-08T13:00:00Z"]]}
  ];

  function getActive() {
    for (var i = 0; i < RACES.length; i++) {
      var r = RACES[i];
      var up = [];
      for (var j = 0; j < r.sessions.length; j++) {
        if (new Date(r.sessions[j][1]) > NOW) up.push(r.sessions[j]);
      }
      if (up.length > 0) return {race:r, upcoming:up};
    }
    return null;
  }

  function isEDT(d) {
    var m = d.getUTCMonth() + 1;
    if (m >= 4 && m <= 10) return true;
    if (m === 3 && d.getUTCDate() >= 8) return true;
    if (m === 11 && d.getUTCDate() <= 6) return true;
    return false;
  }

  function toMTL(u) {
    var d = new Date(u);
    var off = isEDT(d) ? -4 : -5;
    var tz = isEDT(d) ? "EDT" : "EST";
    var loc = new Date(d.getTime() + off * 3600000);
    var h = loc.getUTCHours();
    var mn = loc.getUTCMinutes();
    var ap = h >= 12 ? "PM" : "AM";
    var h12 = h % 12;
    if (h12 === 0) h12 = 12;
    var ms = mn < 10 ? "0" + mn : "" + mn;
    return h12 + ":" + ms + " " + ap + " " + tz;
  }

  function cd(u) {
    var diff = new Date(u) - NOW;
    if (diff <= 0) return "NOW";
    var d = Math.floor(diff / 86400000);
    var h = Math.floor((diff % 86400000) / 3600000);
    var m = Math.floor((diff % 3600000) / 60000);
    if (d > 1) return d + "D " + h + "H";
    if (d === 1) return "1D " + h + "H";
    if (h > 0) return h + "H " + m + "M";
    return m + "M";
  }

  var active = getActive();

  // HEADER - red bar
  var hdr = w.addStack();
  hdr.layoutHorizontally();
  hdr.centerAlignContent();
  hdr.backgroundColor = RED;
  hdr.setPadding(8, 12, 8, 12);

  var f1 = hdr.addText("F1 HUB 2026");
  f1.font = Font.boldSystemFont(13);
  f1.textColor = WHITE;
  hdr.addSpacer();

  if (active) {
    var rb = hdr.addText("R" + active.race.round + " " + active.race.country);
    rb.font = Font.boldSystemFont(11);
    rb.textColor = new Color("#ffffff", 0.80);
  }

  w.addSpacer(8);

  if (!active) {
    var t = w.addText("SEASON COMPLETE");
    t.font = Font.boldSystemFont(16);
    t.textColor = WHITE;
  } else {
    var race = active.race;
    var upcoming = active.upcoming;

    // Race name
    var nm = w.addStack();
    nm.setPadding(0, 12, 0, 12);
    var nameT = nm.addText(race.name.toUpperCase());
    nameT.font = Font.boldSystemFont(14);
    nameT.textColor = WHITE;
    nameT.lineLimit = 1;
    nameT.minimumScaleFactor = 0.7;

    w.addSpacer(6);

    // Sessions - simple list
    for (var i = 0; i < race.sessions.length; i++) {
      var sess = race.sessions[i];
      var past = new Date(sess[1]) < NOW;
      var isN = upcoming.length > 0 && upcoming[0][1] === sess[1];

      var row = w.addStack();
      row.layoutHorizontally();
      row.centerAlignContent();
      row.setPadding(3, 12, 3, 12);

      if (isN) {
        row.backgroundColor = new Color("#e10600", 0.15);
      }

      var nt = row.addText(sess[0].toUpperCase());
      nt.font = Font.boldSystemFont(isN ? 12 : 11);
      nt.textColor = past ? new Color("#444444", 1.0) : (isN ? WHITE : new Color("#cccccc", 1.0));
      nt.lineLimit = 1;
      nt.size = new Size(95, 15);

      row.addSpacer();

      var mt = row.addText(toMTL(sess[1]));
      mt.font = Font.boldSystemFont(isN ? 12 : 11);
      mt.textColor = past ? new Color("#444444", 1.0) : (isN ? WHITE : new Color("#cccccc", 1.0));
      mt.lineLimit = 1;

      row.addSpacer(12);

      var cdT = row.addText(isN ? cd(sess[1]) : "");
      cdT.font = Font.boldSystemFont(11);
      cdT.textColor = RED;
      cdT.lineLimit = 1;
    }
  }

  w.addSpacer();

} catch(e) {
  // Show the error so we can debug
  w.backgroundColor = new Color("#1a0000", 1.0);
  var errT = w.addText("ERROR: " + e.message);
  errT.font = Font.boldSystemFont(11);
  errT.textColor = new Color("#ff4444", 1.0);
  errT.lineLimit = 5;
}

Script.setWidget(w);
if (!config.runInWidget) { await w.presentMedium(); }
Script.complete();
