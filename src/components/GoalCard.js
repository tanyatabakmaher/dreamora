import { esc } from "../lib/dom.js";
import { computeGoal, netReturnPct, parseISODate, depositOf } from "../lib/calc.js";
import { permissionsOf } from "../lib/share.js";
import { fmtDate } from "../lib/format.js";
import { S } from "../strings.js";
import { Gauge } from "./Gauge.js";
import { Chip } from "./ui/Chip.js";
import { CoinsIcon, TrashIcon, PauseIcon, PlayIcon, CalendarIcon, HourglassIcon, CheckCircleIcon } from "./ui/Icons.js";
import { TrackTag } from "./TrackTag.js";
import { ShareIndicator, AvatarStack, getAvatarStack } from "./ShareIndicator.js";
import { getShareIndicator } from "../lib/share.js";

/* Ready-made pictures have a larger copy for the wide banner (pics/cards/goal-N.webp); uploaded pictures are used as they are. */
function bannerSrc(src) { return String(src).replace(/^pics\/icons\/(goal-\d+\.webp)$/, "pics/cards/$1"); }

function num(n) { return Math.round(n).toLocaleString("he-IL"); }

/* Phones only ("vision board"): the card is a taped polaroid with the same information as the wide card.
   Who sees it and the track sit on the picture, the days left are a round stamp, and the cream caption holds the progress bar and the numbers. CSS shows either this block or the wide-card parts, never both. */
function VisionCard(g, c, viewer, banner, startText, delBtn, paused, pausedLine) {
  var pct = Math.max(0, Math.min(100, c.progressPct));
  var interest = c.interest >= 1 && pct > 0 ? Math.round(c.interest) : 0;
  var stamp = c.achieved
    ? '<div class="vb-stamp vb-stamp-done">' + CheckCircleIcon() + "<span>" + esc(S["card.achievedStamp"]) + "</span></div>"
    : paused ? '<div class="vb-stamp vb-stamp-paused"><span>' + esc(S["card.pausedStamp"]) + "</span><b>" + PauseIcon() + "</b><span>" + esc(S["card.paused"]) + "</span></div>"
    : c.daysRemaining === null ? ""
    : '<div class="vb-stamp"><span>' + esc(S["card.daysLeft"]) + '</span><b class="num">' + c.daysRemaining + "</b><span>" + esc(S["card.days"]) + "</span></div>";
  var plan = [S["card.target"] + " " + (c.targetDate ? fmtDate(c.targetDate) : "—")];
  if (!c.achieved) plan.push(g.monthlyDeposit > 0 ? S["card.depositShort"].replace("{amount}", num(g.monthlyDeposit)) : S["card.noDeposit"]);
  if (paused) plan = [pausedLine];
  var label = S["card.gaugeAria"].replace("{pct}", String(Math.round(pct))).replace("{amount}", num(c.balance)).replace("{target}", num(g.targetAmount));
  return '<div class="vb"><span class="vb-tape" aria-hidden="true">' + (paused ? esc(S["card.paused"]) : "") + "</span>" +
    '<div class="vb-pic"><span class="banner-pic" aria-hidden="true">' + banner + "</span>" +
    '<div class="vb-top"><span class="vb-who">' + ShareIndicator(g) + "<span aria-hidden=\"true\">" + esc(S["card." + getShareIndicator(g).kind]) + "</span>" + AvatarStack(g, viewer) + "</span>" +
    TrackTag(g.trackId, netReturnPct(g.annualReturnPct, g.managementFeePct)) + "</div>" + stamp + "</div>" +
    '<div class="vb-cap">' + (g.ownerName ? '<div class="vb-owner">' + esc(S["card.by"].replace("{name}", g.ownerName)) + "</div>" : "") +
    '<div class="vb-row"><h2>' + esc(g.name) + '</h2><span class="vb-pct num" aria-hidden="true">' + Math.round(pct) + "%</span></div>" +
    '<div class="vb-bar" role="img" aria-label="' + esc(label) + '"><i style="width:' + pct.toFixed(1) + '%">' +
    (interest ? '<b style="width:' + (Math.max(1.2, Math.min(pct, interest / g.targetAmount * 100)) / pct * 100).toFixed(1) + '%"></b>' : "") + "</i></div>" +
    '<div class="vb-row vb-money"><span><b class="num">₪' + num(c.balance) + "</b> " + esc(S["card.of"].replace("{target}", num(g.targetAmount))) + "</span>" +
    (interest ? '<span class="vb-int">' + esc(S["card.interestShort"].replace("{amount}", num(interest))) + "</span>" : "") + "</div>" +
    (c.achieved ? '<div class="vb-done">' + esc(S["card.achievedBanner"]) + "</div>" : "") +
    '<div class="vb-dim">' + plan.map(function (x, i) { return i === 1 && !c.achieved && !paused && g.monthlyDeposit > 0 ? '<span class="p-m">' + esc(x) + "</span>" : esc(x); }).join(" · ") + "</div>" +
    '<div class="vb-row vb-dim vb-last"><span>' + esc(startText) + "</span>" + delBtn + "</div></div></div>";
}

/* One goal card (markup string), top to bottom: picture banner (name and track tag on it, owner circle on its edge, private/shared marker in its corner), gauge, two chips, then the monthly deposit row (or the achieved banner).
   Opening it for edit is handled by GoalList. */
export function GoalCard(g, today, viewer) {
  var c = computeGoal(g, today);
  var banner = g.image
    ? '<img src="' + esc(bannerSrc(g.image)) + '" alt="" loading="lazy" decoding="async">'
    : '<span class="banner-emoji" aria-hidden="true">' + esc(g.emoji || "🎯") + "</span>";
  var paused = !!g.pausedAt && !c.achieved;
  var pausedLine = paused ? S["card.pausedLine"].replace("{date}", fmtDate(parseISODate(g.pausedAt))) : "";
  var milestone = paused ? '<div class="milestone milestone-paused">' + PauseIcon() + "<span>" + esc(pausedLine) + "</span></div>"
    : c.achieved
    ? '<div class="milestone milestone-done">' + esc(S["card.achievedBanner"]) + "</div>"
    : '<div class="milestone">' + CoinsIcon() + "<span>" +
        (g.monthlyDeposit > 0
          ? S["card.monthlyDeposit"].replace("{amount}", '<b class="num">' + Math.round(g.monthlyDeposit).toLocaleString("he-IL") + "</b>")
          : S["card.noDeposit"]) +
      "</span></div>";
  var start = parseISODate(g.startDate), role = permissionsOf(g).role, canDelete = !g.fromOthers; /* the owner deletes; a participant leaves */
  var startText = start ? S["card.startedOn"].replace("{date}", fmtDate(start)) : "";
  var delBtn = canDelete ? '<button type="button" class="card-del" data-action="delete" aria-label="' + esc(S[role === "owner" ? "card.deleteAria" : "card.leaveAria"].replace("{name}", g.name)) + '">' + TrashIcon() + "</button>" : "";
  /* Pause / continue: only the goal's owner, and not once it is achieved */
  var canPause = !g.fromOthers && (g.myRole === undefined || g.myRole === "owner") && !c.achieved;
  var pauseBtn = canPause ? '<button type="button" class="card-del ' + (paused ? "card-play" : "card-pause") + '" data-action="pause" aria-label="' + esc(S[paused ? "card.resumeAria" : "card.pauseAria"].replace("{name}", g.name)) + '">' + (paused ? "<span>" + esc(S["resume.yes"]) + "</span>" + PlayIcon() : PauseIcon()) + "</button>" : "";
  var btns = '<span class="card-btns">' + pauseBtn + delBtn + "</span>";
  /* Sits in the cream strip under the picture: when saving started, and the delete button (owners only). */
  var foot = '<div class="card-foot"><span class="card-start">' + esc(startText) + "</span>" + btns + "</div>";
  return '<article class="card' + (c.achieved ? " achieved" : "") + (paused ? " paused" : "") + '" tabindex="0" role="button" data-id="' + esc(g.id) + '" aria-label="' + esc(S["action.edit"] + ": " + g.name) + '">' +
    (c.achieved ? '<div class="success-head">' + CheckCircleIcon() + "<span>" + esc(S["card.achievedHeader"]) + "</span></div>" : "") +
    '<div class="card-banner" style="--n:' + getAvatarStack(g, viewer).layers.length + '"><span class="banner-pic" aria-hidden="true">' + banner + "</span>" +
    '<div class="banner-tag">' + TrackTag(g.trackId, netReturnPct(g.annualReturnPct, g.managementFeePct)) + "</div>" +
    '<div class="banner-name">' + (g.ownerName ? '<div class="owner-line">' + esc(S["card.by"].replace("{name}", g.ownerName)) + "</div>" : "") + "<h2>" + esc(g.name) + "</h2></div>" +
    AvatarStack(g, viewer) + ShareIndicator(g) + "</div>" +
    '<div class="gauge">' + Gauge({ pct: c.progressPct, accumulated: c.balance, interest: c.interest, target: g.targetAmount, id: g.id.replace(/[^A-Za-z0-9_-]/g, "") }) + "</div>" +
    '<div class="chips">' +
    Chip({ tone: "lavender", icon: CalendarIcon(), label: S["card.target"], value: c.targetDate ? fmtDate(c.targetDate) : "—" }) +
    Chip({ tone: "sky", icon: HourglassIcon(), label: S["card.daysLeft"], value: c.daysRemaining === null ? "—" : S["card.daysValue"].replace("{days}", String(c.daysRemaining)) }) +
    "</div>" + milestone + foot + VisionCard(g, c, viewer, banner, startText, btns, paused, pausedLine) + "</article>";
}
