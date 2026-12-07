import { fromHTML } from "../lib/dom.js";
import { S } from "../strings.js";
import { Button } from "./ui/Button.js";
import { Field, setFieldError } from "./ui/Field.js";
import { Message, showMessage, hideMessage } from "./ui/Message.js";
import { createModal } from "./ui/Modal.js";

/* "Delete my account": the user confirms with the password, or by typing the word when the account has no password (Google).
   o.auth = the auth service, o.onDeleted() runs once the account is gone. open(openerEl). */
export function createDeleteAccountDialog(o) {
  var sheet = fromHTML('<div class="sheet del-sheet" role="alertdialog" aria-modal="true" aria-labelledby="da-title"><h2 id="da-title">' + S["del.title"] + "</h2>" +
    '<form id="da-form" novalidate><p>' + S["del.data"] + "</p><p>" + S["del.shared"] + '</p><p id="da-how"></p>' +
    Field({ id: "da-secret", label: "", type: "password", attrs: 'autocomplete="current-password"' }) +
    Message({ kind: "error", id: "da-err" }) +
    '<div class="actions">' + Button({ id: "da-go", type: "submit", variant: "danger", label: S["del.go"], grow: true, attrs: "disabled" }) +
    Button({ id: "da-cancel", variant: "ghost", label: S["del.cancel"], grow: true }) + "</div></form></div>");
  var modal = createModal({ sheet: sheet, center: true });
  var $ = function (id) { return sheet.querySelector("#" + id); };
  var kind = "password", busy = false;
  function ready() { var v = $("da-secret").value; return kind === "password" ? v.length > 0 : v.trim() === S["del.word"]; }
  function sync() { $("da-go").disabled = busy || !ready(); }
  $("da-secret").addEventListener("input", function () { setFieldError(sheet, "da-secret", ""); hideMessage($("da-err")); sync(); });
  $("da-cancel").addEventListener("click", modal.close);
  $("da-form").addEventListener("submit", function (ev) {
    ev.preventDefault();
    if (!ready() || busy) return;
    busy = true; sync(); hideMessage($("da-err"));
    o.auth.deleteAccount($("da-secret").value).then(function () {
      modal.close(); o.onDeleted();
    }).catch(function (e) {
      busy = false; sync();
      if (e && e.wrong) { setFieldError(sheet, "da-secret", S["del.err.password"]); $("da-secret").focus(); }
      else showMessage($("da-err"), S["del.err.generic"]);
    });
  });
  return {
    open: function (opener) {
      busy = false; $("da-secret").value = ""; setFieldError(sheet, "da-secret", ""); hideMessage($("da-err")); $("da-go").disabled = true;
      o.auth.accountKind().then(function (k) {
        kind = k;
        $("da-how").innerHTML = k === "password" ? S["del.confirm.password"] : S["del.confirm.word"];
        $("da-secret-field").querySelector("label").textContent = k === "password" ? S["del.field.password"] : S["del.field.word"];
        $("da-secret").type = k === "password" ? "password" : "text";
        $("da-secret").setAttribute("autocomplete", k === "password" ? "current-password" : "off");
        sync();
      }).catch(function () { kind = "password"; });
      modal.open(opener, "#da-secret");
    },
    destroy: function () { modal.destroy(); }
  };
}
