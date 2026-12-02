"""Emit a standalone Google Apps Script that rebuilds the v2 DevFest deck from the DevFest master template."""

import json
import pathlib
import sys

sys.path.insert(0, str(pathlib.Path(__file__).parent))
import build_v2 as B  # noqa: E402

d = B.build()
ids = json.loads((B.ASSETS / "drive_ids.json").read_text())
spec = []
for s in d.slides:
    spec.append({"id": s["id"], "tmpl": s["tmpl"], "notes": s["notes"],
                 "texts": {k: {**v, "runs": [[r[0], r[1]] for r in v["runs"]]} for k, v in s["texts"].items()},
                 "els": [{**e, "runs": [[r[0], r[1]] for r in e.get("runs", [])]} for e in s["els"]],
                 "lines": s["lines"]})

tmpl_keys = {t: list(m.values()) for t, m in B.TEMPLATE_ELEMS.items()}
tmpl_ids = {t: list(m.keys()) for t, m in B.TEMPLATE_ELEMS.items()}

js = r"""/**
 * [DevFest:Extended] AI Agent Evals — Holiday Giftshop (Visual v2)
 *
 * Rebuilds the visual-first v2 deck ON TOP OF the real DevFest:Extended master template:
 *  - copies the master deck, keeps only its Cover / Section frame / Content chrome slides
 *  - duplicates them per slide, then draws native editable diagrams (pill nodes, curved connectors,
 *    mono annotations) plus Nano Banana illustrations & icons loaded from Drive.
 *
 * HOW TO RUN: script.google.com -> New project -> paste -> Run buildDevFestEvalDeckV2 -> authorize.
 * Needs read access to the master deck and to the asset folder (ASSET_IDS below).
 */

var MASTER_ID = '1W977RAZMBpIU4LTqhf92uOO4AGGEy_8q6Q9SmSeI0Yw';
var TEMPLATE_IDS = __TMPL_IDS__;
var TEMPLATE_KEYS = __TMPL_KEYS__;
var CONTENT_KEEP = ['h5392727e58ce1d50_0_236', 'h5392727e58ce1d50_0_237', 'h5392727e58ce1d50_0_238'];
var ASSET_IDS = __ASSET_IDS__;

function buildDevFestEvalDeckV2() {
  var file = DriveApp.getFileById(MASTER_ID).makeCopy('[DevFest:Extended] AI Agent Evals — Holiday Giftshop (Visual v2)');
  var deck = SlidesApp.openById(file.getId());
  var keep = Object.keys(TEMPLATE_IDS);
  deck.getSlides().forEach(function (sl) { if (keep.indexOf(sl.getObjectId()) < 0) sl.remove(); });
  var content = deck.getSlideById('__CONTENT__');
  content.getPageElements().forEach(function (el) { if (CONTENT_KEEP.indexOf(el.getObjectId()) < 0) el.remove(); });
  var section = deck.getSlideById('__SECTION__');
  section.getPageElements().forEach(function (el) {
    if (TEMPLATE_IDS['__SECTION__'].indexOf(el.getObjectId()) < 0) el.remove();
  });

  var blobs = {};
  function blob(name) { if (!blobs[name]) blobs[name] = DriveApp.getFileById(ASSET_IDS[name]).getBlob(); return blobs[name]; }

  var spec = getSpecV2_();
  spec.forEach(function (sd, idx) {
    var tmpl = deck.getSlideById(sd.tmpl);
    var order = tmpl.getPageElements().map(function (e) { return e.getObjectId(); });
    var slide = tmpl.duplicate();
    slide.move(idx);
    var els = slide.getPageElements();
    var byKey = {};
    TEMPLATE_IDS[sd.tmpl].forEach(function (oid, i) { byKey[TEMPLATE_KEYS[sd.tmpl][i]] = els[order.indexOf(oid)]; });

    Object.keys(sd.texts).forEach(function (key) {
      var t = sd.texts[key];
      var sh = byKey[key].asShape();
      writeRuns_(sh.getText(), t.runs, t.size, t.color, t.bold, t.mono, t.align || 'START', t.ls || 100, t.font);
      if (t.box) { sh.setLeft(t.box[0]); sh.setTop(t.box[1]); }
    });

    var map = {};
    sd.els.forEach(function (e) {
      if (e.t === 'image') {
        map[e.id] = slide.insertImage(blob(e.name), e.x, e.y, e.w, e.h);
        return;
      }
      var sh = (e.kind === 'TEXT_BOX') ? slide.insertTextBox('', e.x, e.y, e.w, e.h)
                                       : slide.insertShape(SlidesApp.ShapeType[e.kind], e.x, e.y, e.w, e.h);
      map[e.id] = sh;
      if (e.fill) sh.getFill().setSolidFill(e.fill); else sh.getFill().setTransparent();
      if (e.outline) {
        sh.getBorder().getLineFill().setSolidFill(e.outline);
        sh.getBorder().setWeight(e.ow);
        sh.getBorder().setDashStyle(e.dash ? SlidesApp.DashStyle.DASH : SlidesApp.DashStyle.SOLID);
      } else { sh.getBorder().setTransparent(); }
      sh.setContentAlignment(SlidesApp.ContentAlignment[e.valign]);
      if (e.runs.length) writeRuns_(sh.getText(), e.runs, e.size, e.color, e.bold, e.mono, e.align, e.ls);
    });

    sd.lines.forEach(function (ln) {
      var line;
      if (ln.free) {
        line = slide.insertLine(SlidesApp.LineCategory.STRAIGHT, ln.free[0], ln.free[1], ln.free[2], ln.free[3]);
      } else {
        var a = map[ln.a].getConnectionSites(), b = map[ln.b].getConnectionSites();
        line = slide.insertLine(SlidesApp.LineCategory[ln.cat], a[ln.sa] || a[0], b[ln.sb] || b[0]);
        if (ln.arrow === 'FILL_ARROW') line.setEndArrow(SlidesApp.ArrowStyle.FILL_ARROW);
        if (ln.dash) line.setDashStyle(SlidesApp.DashStyle.DASH);
      }
      line.getLineFill().setSolidFill(ln.color);
      line.setWeight(ln.w);
    });

    if (sd.notes) slide.getNotesPage().getSpeakerNotesShape().getText().setText(sd.notes);
  });

  keep.forEach(function (id) { deck.getSlideById(id).remove(); });
  Logger.log('Created: ' + deck.getUrl());
  return deck.getUrl();
}

function writeRuns_(tr, runs, size, color, bold, mono, align, ls, font) {
  var full = runs.map(function (r) { return r[0]; }).join('');
  tr.setText(full);
  if (!full) return;
  var st = tr.getTextStyle();
  st.setFontFamily(font || (mono ? 'JetBrains Mono' : 'Google Sans')).setFontSize(size).setBold(Boolean(bold)).setForegroundColor(color);
  var i = 0;
  runs.forEach(function (r) {
    var n = r[0].length, o = r[1] || {};
    if (n && Object.keys(o).length) {
      var rs = tr.getRange(i, i + n).getTextStyle();
      if (o.color) rs.setForegroundColor(o.color);
      if (o.bold !== undefined) rs.setBold(o.bold);
      if (o.size) rs.setFontSize(o.size);
      if (o.mono !== undefined) rs.setFontFamily(o.mono ? 'JetBrains Mono' : 'Google Sans');
    }
    i += n;
  });
  tr.getParagraphStyle().setParagraphAlignment(SlidesApp.ParagraphAlignment[align]).setLineSpacing(ls);
}

function getSpecV2_() {
  return __SPEC__;
}
"""
js = (js.replace("__TMPL_IDS__", json.dumps(tmpl_ids)).replace("__TMPL_KEYS__", json.dumps(tmpl_keys))
      .replace("__ASSET_IDS__", json.dumps({k: v for k, v in ids.items() if not k.startswith("_")}, indent=1))
      .replace("__CONTENT__", B.CONTENT).replace("__SECTION__", B.SECTION)
      .replace("__SPEC__", json.dumps(spec, ensure_ascii=False, indent=1)))
out = B.SCRATCH / "agent-eval-workshop" / "scripts" / "build_eval_workshop_slides_devfest_v2.gs"
out.write_text(js)
print(out, len(js))
