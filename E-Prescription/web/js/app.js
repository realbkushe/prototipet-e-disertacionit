import { api } from "./api.js";
const $ = (s) => document.querySelector(s),
  path = ["/", "/index.html"].includes(location.pathname)
    ? "/pharmacy/prescriptions.html"
    : location.pathname;
const routes = {
  doctor: ["Mjek", "MedicalMSP"],
  pharmacy: ["Farmacist", "PharmacyMSP"],
  depot: ["Operator i depos", "DepotMSP"],
  administration: ["Administrator", "CentralMSP"],
  audit: ["Auditues", "CentralMSP"]
};
const [role, org] = routes[path.split("/")[1]];
const environment = await (await fetch("/mode")).json();
const currentRole = {
  doctor: "doctor",
  pharmacy: "pharmacist",
  depot: "depot",
  administration: "admin",
  audit: "auditor"
}[path.split("/")[1]];
if (environment.mode === "memory") {
  sessionStorage.token = environment.roles[currentRole];
  $("#subtitle").textContent = "Kontrolloni statusin dhe kushtet e ekzekutimit.";
  $("footer").textContent = location.host;
  const picker = document.createElement("select");
  for (const [route, [title]] of Object.entries(routes)) picker.add(new Option(title, route));
  picker.value = path.split("/")[1];
  picker.onchange = () =>
    (location.href = [...document.links].find((a) =>
      a.pathname.startsWith("/" + picker.value + "/")
    ).href);
  $("aside").insertBefore(picker, $("nav"));
}
$("#role").textContent = role;
$("#org").textContent = org;
for (const a of document.links) {
  a.hidden = a.pathname.split("/")[1] !== path.split("/")[1];
  if (a.pathname === path) a.className = "active";
}
const message = (s) => ($("#message").textContent = s);
const input = (name, title, type = "text") =>
  `<input name="${name}" aria-label="${title}" placeholder="${title}" type="${type}" required>`;
const rx = input("rxId", "Identifikuesi i recetës"),
  request = input("requestId", "Identifikuesi i furnizimit"),
  code = input("code", "Kodi i barit");
const titles = {
  ACTIVE: "Aktive",
  CANCELLED: "Anuluar",
  EXECUTED: "E ekzekutuar",
  OPEN: "Në pritje",
  COMPLETED: "Përfunduar"
};
const time = (t) => new Date(t * 1000).toLocaleString("sq-AL");
const heading = (s) => ($("h1").textContent = s);
function report(v) {
  $("#content").innerHTML = '<section class="full"><pre></pre></section>';
  $("pre").textContent = JSON.stringify(v.result, null, 2);
  if (v.txId)
    message(
      v.mode === "memory"
        ? "Veprimi lokal " + v.txId
        : "Transaksioni " + v.txId + " · Blloku " + v.block
    );
}
async function run(button, fn) {
  button.disabled = true;
  message("Në përpunim…");
  try {
    const v = await fn();
    message("");
    if (v) report(v);
  } catch (e) {
    message(e.message);
  } finally {
    button.disabled = false;
  }
}
function form(fields, text, fn) {
  const s = document.createElement("section");
  s.innerHTML = `<form>${fields}<button>${text}</button></form>`;
  $("#tools").append(s);
  const f = s.firstElementChild;
  f.onsubmit = (e) => {
    e.preventDefault();
    run(e.submitter || f.querySelector("button"), () =>
      fn(Object.fromEntries(new FormData(f)), f)
    );
  };
  return f;
}
$("#identity").onclick = () => $("dialog").showModal();
$("#logout").onclick = () => {
  sessionStorage.clear();
  location.reload();
};
$("#login").onsubmit = async (e) => {
  e.preventDefault();
  sessionStorage.token = new FormData(e.target).get("token");
  e.target.reset();
  $("dialog").close();
  try {
    const v = await api("session");
    sessionStorage.authenticatedUser = v.user;
    const route = {
      doctor: "doctor",
      pharmacist: "pharmacy",
      admin: "administration",
      auditor: "audit",
      depot: "depot"
    }[v.role];
    if (route !== path.split("/")[1])
      location.href = [...document.links].find((a) =>
        a.pathname.startsWith("/" + route + "/")
      ).href;
    else $("#identity").textContent = "Identiteti · " + v.user;
  } catch (e) {
    sessionStorage.clear();
    message(e.message);
  }
};
if (sessionStorage.token) {
  const user = environment.mode === "fabric" && sessionStorage.authenticatedUser;
  $("#identity").textContent = user ? "Identiteti · " + user : "Ndrysho identitetin";
}
function render({ rx, details, check } = {}) {
  $("#content").innerHTML =
    '<section><div class="row"><h3 id="rx"></h3><mark></mark></div><hr><div class="row" id="tiles"></div><table><thead><tr><th>Kodi i barit</th><th>Doza</th><th>Sasia</th><th>Udhëzimet</th></tr></thead><tbody></tbody></table><div class="bar"><button class="light" id="history">Hap historikun</button><button id="execute">Ekzekuto recetën</button></div><pre id="historyText"></pre></section><div><section><h3>Kontrollet</h3><hr><div id="checks"></div></section><section><h3>Të dhënat private</h3><p>collectionPrescriptionDetails</p><small>MedicalMSP dhe PharmacyMSP</small></section></div>';
  $("#rx").textContent = rx ? "Receta " + rx.rxId : "Receta";
  $("mark").textContent = rx ? titles[rx.status] : "Pa verifikuar";
  for (const [name, value] of Object.entries({
    Pacienti: details ? "••••" + details.patientId.slice(-3) : "—",
    "Organizata lëshuese": rx?.createdByMSP || "—",
    "Krijuar më": rx ? time(rx.createdAt) : "—",
    Afati: rx ? time(rx.validUntil) : "—"
  })) {
    const div = document.createElement("div");
    div.className = "tile";
    div.textContent = name;
    const v = document.createElement("strong");
    v.textContent = value;
    div.append(v);
    $("#tiles").append(div);
  }
  for (const d of details?.drugs || []) {
    const row = $("tbody").insertRow();
    for (const k of ["code", "dose", "quantity", "instructions"])
      row.insertCell().textContent = d[k];
  }
  const checks = {
    "Identiteti dhe roli": !!rx,
    "Statusi dhe afati": rx && !check.reasons.some((r) => ["INACTIVE", "EXPIRED"].includes(r)),
    "Barnat e lejuara": rx && !check.reasons.includes("DRUG_NOT_AUTHORIZED"),
    Furnizimi: rx && !check.reasons.includes("SUPPLY_PENDING"),
    Ekzekutimi: rx?.status === "EXECUTED"
  };
  for (const [k, v] of Object.entries(checks)) {
    const div = document.createElement("div");
    div.className = "check" + (v ? " ok" : "");
    div.innerHTML = `<i>${v ? "✓" : "·"}</i>${k}<small>${!rx ? "Në pritje të verifikimit" : v ? "Konfirmuar" : k === "Ekzekutimi" ? titles[rx.status] : "Kusht i paplotësuar"}</small>`;
    $("#checks").append(div);
  }
  $("#history").disabled = !rx;
  $("#execute").disabled = !check?.allowed;
  if (!rx) return;
  const rxId = rx.rxId;
  $("#history").onclick = (e) =>
    run(e.target, async () => {
      $("#historyText").textContent = (await api("getStatusHistory", { rxId })).result
        .map((r) => time(r.time) + " · " + r.action + " · " + r.outcome)
        .join("\n");
    });
  $("#execute").onclick = (e) =>
    run(e.target, async () => {
      let tx;
      try {
        tx = await api("executePrescription", { rxId });
      } finally {
        render();
        await verify(rxId);
      }
      const s = document.createElement("div");
      s.className = "receipt full";
      for (const [t, v] of Object.entries({
        "Rezultati i veprimit":
          tx.mode === "memory"
            ? tx.txId
            : tx.txId + " · Blloku " + tx.block,
        "Gjendja e recetës": titles[tx.result.status],
        Vendimi: tx.result.allowed ? "Ekzekutuar" : tx.result.reasons.join(", "),
        Historiku: (await api("getStatusHistory", { rxId })).result
          .map((r) => r.action)
          .join(" · ")
      })) {
        const el = document.createElement("section");
        el.innerHTML = "<h3>" + t + "</h3><p></p>";
        el.lastChild.textContent = v;
        s.append(el);
      }
      $("#content").append(s);
    });
}
async function verify(rxId) {
  render((await api("verifyPrescription", { rxId })).result);
}
if (path.includes("pharmacy/prescriptions")) {
  heading("Verifikimi dhe ekzekutimi i recetës");
  const f = form("<b>Identifikuesi i recetës</b>" + rx, "Verifiko në rrjet", (d) => {
    render();
    return verify(d.rxId);
  });
  f.oninput = () => render();
  render();
} else if (path.includes("create-prescription")) {
  heading("Krijimi i recetës");
  const f = form(
    input("patientId", "Identifikuesi i pacientit") +
      input("validUntil", "Afati", "datetime-local") +
      '<div id="drugs"></div><button type="button" id="add">Shto bar</button>',
    "Konfirmo recetën",
    (d, form) => {
      const drugs = [...form.querySelectorAll(".drug")].map((row) =>
        Object.fromEntries(
          [...row.children].map((i) => [i.name, i.type === "number" ? Number(i.value) : i.value])
        )
      );
      return api("createPrescription", {
        validUntil: Math.floor(Date.parse(d.validUntil) / 1000),
        prescription: { patientId: d.patientId, drugs }
      });
    }
  );
  $("#add").onclick = () =>
    $("#drugs").insertAdjacentHTML(
      "beforeend",
      '<div class="drug">' +
        code +
        input("dose", "Doza") +
        input("quantity", "Sasia", "number") +
        input("instructions", "Udhëzimet") +
        "</div>"
    );
  $("#add").click();
} else if (path.includes("doctor/")) {
  heading("Recetat e lëshuara");
  form("", "Lista e recetave të mia", () => api("listMyPrescriptions", {}));
  form(rx, "Shfaq recetën", (d) => api("getPrescription", d));
  form(rx + input("reason", "Arsyeja e anulimit"), "Anulo recetën", (d) =>
    api("cancelPrescription", d)
  );
} else if (path.includes("supply-requests")) {
  heading("Kërkesat e furnizimit");
  if (path.includes("pharmacy/")) {
    const supplyForm = form(
      rx +
        '<div id="supplyDrugs"></div><button type="button" id="addSupplyDrug">Shto bar</button>',
      "Kërko furnizim",
      (data) => {
        const missingDrugs = [...supplyForm.querySelectorAll(".drug")].map((row) => ({
          code: row.querySelector('[name="code"]').value.trim(),
          quantity: Number(row.querySelector('[name="quantity"]').value)
        }));
        return api("openSupplyRequest", { rxId: data.rxId, missingDrugs });
      }
    );
    $("#addSupplyDrug").onclick = () => {
      $("#supplyDrugs").insertAdjacentHTML(
        "beforeend",
        '<div class="drug">' +
          code +
          input("quantity", "Sasia", "number") +
          '<button type="button" class="light">Hiq</button></div>'
      );
      const row = $("#supplyDrugs").lastElementChild;
      row.querySelector("button").onclick = () => {
        if (supplyForm.querySelectorAll(".drug").length > 1) row.remove();
      };
    };
    $("#addSupplyDrug").click();
  }
  form("", "Shfaq kërkesat në pritje", () => api("getPendingSupplyRequests", {}));
  form(request, "Shfaq kërkesën", (d) => api("getSupplyRequest", d));
  if (path.includes("depot/"))
    form(request, "Përfundo furnizimin", (d) => api("completeSupplyRequest", d));
} else if (path.includes("administration/")) {
  heading("Administrimi i barnave");
  if (path.includes("directives"))
    form(code + input("text", "Direktiva"), "Ruaj direktivën", (d) => api("updateDirective", d));
  else {
    form(code + input("name", "Emërtimi"), "Regjistro barin", (d) => api("registerDrug", d));
    form(
      code +
        '<select name="status"><option value="true">Aktiv</option><option value="false">Joaktiv</option></select>',
      "Përditëso",
      (d) => api("updateDrugStatus", d)
    );
  }
  form("", "Lista e barnave të lejuara", () => api("getAuthorizedDrugs", {}));
} else {
  heading("Historiku i recetës");
  if (path.includes("audit/")) form(rx, "Përmbledhje auditimi", (d) => api("getAuditSummary", d));
  form(rx, "Hap historikun", (d) =>
    api(path.includes("audit/") ? "getHistory" : "getStatusHistory", d)
  );
}
