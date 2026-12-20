import { api } from "./api.js";
import { config, read, write, sign, clause } from "./thor.js";
import { verifyTraceRoot } from "./verifyTraceRoot.js";
import { participantSession, requireRole, checkOwner, changeParticipant } from "./participants.js";
const $ = (s) => document.querySelector(s),
  page = location.pathname.split("/").pop().split(".")[0] || "records";
const msg = (t) => ($("#message").textContent = t || "");
const hash = (t) => (ethers.isHexString(t, 32) ? t : ethers.id(t.trim()));
const L = "HiveDataLedger",
  A = "ApiaryRegistry",
  B = "BatchRegistry",
  P = "ProductTraceability";
const label = (key, title, type = "text", value = "") =>
  `<label>${title}<input name="${key}" type="${type}" step="any" value="${value}" required></label>`;
const hive = label("hiveId", "Kosherja", "text", "K-001"),
  batch = label("batch", "ID e serisë"),
  product = label("product", "Numri i produktit");
const button = (t) => `<button type="submit">${t}</button>`;
function panel(title, content, full = false) {
  const section = document.createElement("section");
  if (full) section.className = "full";
  section.innerHTML = `<h2>${title}</h2><article>${content}</article>`;
  $("#panels").append(section);
  return section.querySelector("article");
}
function form(title, fields, text, action, full = false) {
  const box = panel(title, "<form>" + fields + button(text) + "</form>", full);
  const f = box.querySelector("form");
  f.onsubmit = async (e) => {
    e.preventDefault();
    const b = e.submitter || f.querySelector("button");
    b.disabled = true;
    msg("Në përpunim…");
    try {
      const result = await action(Object.fromEntries(new FormData(f)), f);
      msg(result);
      if (typeof result === "string") {
        let output = box.querySelector(".actionResult");
        if (!output) {
          output = document.createElement("pre");
          output.className = "actionResult";
          box.append(output);
        }
        output.textContent = result;
      }
    } catch (err) {
      msg(err.shortMessage || err.message);
    } finally {
      b.disabled = false;
    }
  };
  return box;
}
const title = (t) => ($("h1").textContent = t);
await participantSession(page, msg);
const selected = [...document.links].find((a) => a.pathname.endsWith("/" + page + ".html"));
selected?.classList.add("selected");
const statuses = ["Në pritje", "Pranuar", "Refuzuar", "Të gjitha"];
function recordsPanel(title, initial, onSelect) {
  let filters, cursor = 0n;
  const options = statuses.map((status, i) =>
    `<option value="${i}" ${i === initial ? "selected" : ""}>${status}</option>`
  ).join("");
  const box = form(title, hive + `<label>Statusi<select name="status">${options}</select></label>`,
    "Shfaq regjistrimet", async (data) => {
      filters = { hiveId: hash(data.hiveId), status: Number(data.status) };
      await fetchPage(0n);
    });
  box.insertAdjacentHTML("beforeend",
    '<p class="pageStatus" role="status"></p><table><thead><tr><th>Data</th><th>Aktiviteti</th><th>Sasia (kg)</th><th>Statusi</th><th>Regjistrimi</th></tr></thead><tbody></tbody></table><button type="button" class="nextPage" hidden>Faqja pasuese</button>');
  const rows = box.querySelector("tbody");
  const next = box.querySelector(".nextPage");
  const indicator = box.querySelector(".pageStatus");
  next.onclick = () => fetchPage(cursor).catch((error) => msg(error.shortMessage || error.message));
  for (const field of box.querySelectorAll("input, select")) field.onchange = () => {
    next.hidden = true;
    rows.replaceChildren();
    indicator.textContent = "";
    box.querySelector("fieldset")?.remove();
  };
  async function fetchPage(start) {
    next.hidden = true;
    rows.replaceChildren();
    indicator.textContent = "";
    box.querySelector("fieldset")?.remove();
    const { hiveId, status } = filters;
    await checkOwner(hiveId);
    const [ids, remaining] = await read(L, "getRecordsPage", hiveId, status, start, 20);
    const records = await Promise.all(ids.map(async (id) =>
      [id, await read(L, "getRecord", id), await api("records/" + id)]));
    for (const [id, record, data] of records) {
      const row = rows.insertRow();
      row.title = id;
      for (const value of [
        new Date(data.observedAt * 1000).toLocaleDateString("sq-AL"),
        data.activity,
        data.quantity ?? "—",
        record.correctedBy === ethers.ZeroHash ? statuses[Number(record.status)] : "Korrigjuar"
      ]) row.insertCell().textContent = value;
      const select = document.createElement("button");
      select.textContent = onSelect && record.status === 0n ? "Shqyrto" : "Hap";
      select.onclick = () => {
        box.querySelector("fieldset")?.remove();
        const details = document.createElement("fieldset");
        const legend = document.createElement("legend");
        const content = document.createElement("pre");
        legend.textContent = "Regjistrimi";
        content.textContent = "ID: " + id + "\n" + JSON.stringify(data, null, 2);
        details.append(legend, content);
        box.append(details);
        onSelect?.(id, record.status);
      };
      row.insertCell().append(select);
    }
    cursor = remaining;
    next.hidden = cursor === 0n;
    indicator.textContent = records.length
      ? records.length + " regjistrime në këtë faqe."
      : "Asnjë regjistrim në këtë faqe për filtrin e zgjedhur.";
  }
  return () => {
    rows.replaceChildren();
    next.hidden = true;
    box.querySelector("fieldset")?.remove();
    indicator.textContent = "Përditësoni listën pas vendimit.";
  };
}
if (page === "participants") {
  title("Administrimi i pjesëmarrësve");
  const box = form("Adresat dhe rolet",
    label("address", "Adresa publike (0x…)") +
    '<label>Roli<select name="role"><option value="producer">Prodhues</option><option value="seller">Shitës</option></select></label>' +
    '<label>Veprimi<select name="action"><option value="activate">Aktivizo dhe krijo kodin</option><option value="code">Gjenero kod të ri</option><option value="deactivate">Çaktivizo</option></select></label>',
    "Zbato ndryshimin", async (data) => {
      box.querySelector(".actionResult")?.remove();
      return changeParticipant(data.address, data.role, data.action);
    }, true);
  const list = form("Pjesëmarrësit e administruar", "", "Përditëso listën", async () => {
    const rows = list.querySelector("tbody");
    rows.replaceChildren();
    for (const entry of await api("admin/participants")) {
      const row = rows.insertRow();
      for (const value of [
        entry.address, entry.role === "producer" ? "Prodhues" : "Shitës",
        entry.active ? "Aktiv" : "Joaktiv", entry.hasCode ? "I lëshuar" : "Pa kod aktiv"
      ]) row.insertCell().textContent = value;
    }
  }, true);
  list.insertAdjacentHTML("beforeend", "<table><thead><tr><th>Adresa</th><th>Roli</th><th>Autorizimi</th><th>Kodi i aksesit</th></tr></thead><tbody></tbody></table>");
} else if (["records", "index", "dashboard"].includes(page)) {
  title("Regjistrimi i të dhënave të prodhimit");
  form(
    "Shto regjistrim të ri",
    hive +
      '<label>Lloji i aktivitetit<select name="activity"><option>Mbledhje mjalti</option><option>Kontroll i kosheres</option><option>Ushqyerje</option><option>Trajtim shëndetësor</option></select></label>' +
      label("observedAt", "Data", "date", new Date().toISOString().slice(0, 10)) +
      '<label>Sasia (kg)<input name="quantity" type="number" min="0" step="any"></label><label>Shënime<textarea name="notes"></textarea></label><details><summary>Korrigjim</summary><input name="correctionOf" placeholder="ID e regjistrimit të mëparshëm"></details>',
    "＋ Ruaj regjistrimin",
    async (d) => write(L, "submitRecord", ...(await api("records", d)).args)
  );
  recordsPanel("Historiku i koshereve", 1);
  if (page === "dashboard")
    form(
      "Importi i matjeve MSPB",
      label("csv", "Skedari CSV", "file") +
        label("hive", "Kolona e kosheres", "text", "hiveId") +
        label("time", "Kolona e kohës", "text", "timestamp"),
      "Importo matjet",
      async (d) => {
        const groups = await api("import", {
          csv: await d.csv.text(),
          fields: { hive: d.hive, time: d.time }
        });
        const results = [];
        for (const group of groups)
          results.push(
            await sign(await Promise.all(group.map((r) => clause(L, "submitRecord", ...r.args))))
          );
        return results.join("\n");
      },
      true
    );
} else if (page === "hives") {
  title("Administrimi i koshereve");
  const a = label("apiary", "Bletorja");
  form("Bletorja", a, "Regjistro", (d) => write(A, "registerApiary", hash(d.apiary)));
  form("Kosherja", a + hive, "Regjistro", (d) =>
    write(A, "registerHive", hash(d.apiary), hash(d.hiveId))
  );
  form(
    "Burimi i të dhënave",
    hive + label("source", "Burimi", "text", "MANUAL") + label("address", "Adresa e autorizuar"),
    "Autorizo",
    (d) => write(A, "registerSource", hash(d.hiveId), hash(d.source), d.address),
    true
  );
} else if (page === "record-review") {
  title("Shqyrtimi i regjistrimeve");
  const resetRecords = recordsPanel("Regjistrimet e kosheres", 0, (id, status) => {
    review.querySelector("[name=id]").value = status === 0n ? id : "";
  });
  const review = form(
    "Vendimi i prodhuesit",
    label("id", "Regjistrimi") +
      '<select name="status"><option value="yes">Prano</option><option value="no">Refuzo</option></select><label>Arsyeja e refuzimit<input name="reason"></label>',
    "Ruaj vendimin",
    async (d) => {
      await requireRole("producer");
      const result = await write(L, "reviewRecord", d.id, d.status === "yes", d.reason);
      review.querySelector("[name=id]").value = "";
      resetRecords();
      return result;
    }
  );
} else if (page === "batches") {
  title("Seritë e prodhimit");
  const list = (t) => t.split(",").map((s) => hash(s.trim()));
  form("Seri e re", batch + label("hives", "Kosheret, të ndara me presje"), "Krijo serinë", (d) =>
    write(B, "createBatch", hash(d.batch), list(d.hives))
  );
  form(
    "Regjistrimet e pranuara",
    batch + label("records", "Identifikuesit, të ndarë me presje"),
    "Shto regjistrimet",
    (d) => write(B, "addRecordsToBatch", hash(d.batch), list(d.records))
  );
  form("Mbyllja e serisë", batch, "Mbyll serinë", (d) => write(B, "closeBatch", hash(d.batch)));
  form(
    "Përditësimi pas korrigjimit",
    batch + label("position", "Pozicioni në seri, duke nisur nga 1", "number"),
    "Përdor korrigjimin",
    (d) => write(B, "replaceCorrectedRecord", hash(d.batch), Number(d.position) - 1)
  );
} else if (page === "products") {
  document.body.className = "honey";
  title("Etiketimi i produktit");
  form(
    "Shto të dhëna të reja",
    batch +
      product +
      label("origin", "Prejardhja") +
      label("type", "Lloji i produktit") +
      label("date", "Data e prodhimit", "date") +
      label("weight", "Pesha neto (kg)", "number"),
    "Ruaj të dhënat",
    async (d) => {
      const ref = JSON.stringify(d);
      const out = await write(
        P,
        "createProduct",
        hash(d.product),
        hash(d.batch),
        ethers.id(ref),
        ref
      );
      showQR(hash(d.product));
      $("#labelStatus").textContent =
        "Produkti u regjistrua. Publikimi kërkon verifikimin e shitësit.";
      $("#code").textContent = d.product + " · " + d.batch;
      return out;
    },
    true
  );
  panel(
    "Etiketa e gjurmueshmërisë",
    '<div class="labelCard"><p id="code"></p><p id="labelStatus"></p><img id="qr" hidden alt="Kodi QR i produktit"><div id="qrActions" hidden><a id="qrDownload" download="BeeTrace-QR.png">Shkarko QR</a><a id="qrOpen" target="_blank" rel="noopener">Hap verifikimin</a><button type="button" id="printLabel">Printo etiketën</button></div></div>',
    true
  );
  form(
    "Etiketë e produktit ekzistues",
    product,
    "Gjenero kodin QR",
    async (d) => {
      const id = hash(d.product);
      const item = await read(P, "getProduct", id);
      showQR(id);
      $("#code").textContent = d.product + " · " + item.batchId;
      $("#labelStatus").textContent =
        item.status === 1n ? "Publikuar" : "Në pritje të publikimit";
      return "Kodi QR u gjenerua.";
    },
    true
  );
  form("Caktimi i shitësit", product +
    '<label>Adresa e shitësit<input name="seller" placeholder="0x…"></label>' +
    '<p>Me adresë bosh, produktin mund ta publikojë çdo shitës i autorizuar.</p>',
    "Ruaj caktimin", async (data) => {
      await requireRole("producer");
      const address = data.seller.trim() ? ethers.getAddress(data.seller.trim()) : ethers.ZeroAddress;
      return write(P, "assignSeller", hash(data.product), address);
    }, true);
  if (config.QualityAttestation) qualityForms();
  function showQR(id) {
    $("#qr").hidden = false;
    $("#qr").src = "/qr/" + id;
    $("#qrActions").hidden = false;
    $("#qrDownload").href = "/qr/" + id;
    $("#qrOpen").href = "/customer/traceability.html?product=" + encodeURIComponent(id);
    $("#printLabel").onclick = () => window.print();
  }
} else {
  const seller = page !== "traceability";
  title("Verifikimi i prejardhjes së produktit");
  const box = form(
    "Të dhënat e produktit",
    product,
    "Verifiko",
    async (d) => {
      const p = await read(P, seller ? "getProduct" : "getPublicTrace", hash(d.product));
      const trace = await verifyTraceRoot(p);
      if (!seller && config.TraceabilityInspector) {
        const evidence = await read("TraceabilityInspector", "inspect", hash(d.product));
        if (!evidence[0]) throw Error("Prova e gjurmueshmërisë nuk përputhet.");
        return (
          trace +
          "\nRegjistrime: " +
          evidence[2] +
          " · Korrigjuar: " +
          evidence[3] +
          (await qualitySummary(hash(d.product)))
        );
      }
      return trace;
    },
    !seller
  );
  if (seller)
    form("Publikimi i produktit", product, "Verifiko dhe publiko", async (d) => {
      await requireRole("seller");
      const id = hash(d.product);
      const assigned = await read(P, "assignedSeller", id);
      if (assigned !== ethers.ZeroAddress && ethers.getAddress(assigned) !== sessionStorage.btAddress)
        throw Error("Prodhuesi ia ka caktuar produktin një shitësi tjetër.");
      await verifyTraceRoot(await read(P, "getProduct", id));
      return write(P, "verifyAndPublish", id);
    });
  if (seller && config.QualityAttestation) qualityForms();
  const id = new URLSearchParams(location.search).get("product");
  if (id) {
    box.querySelector("input").value = id;
    box.querySelector("form").requestSubmit();
  }
}

async function qualitySummary(id) {
  if (!config.QualityAttestation) return "";
  const rows = await read("QualityAttestation", "getAttestations", id);
  return (
    "\n" +
    rows
      .map(
        (item, i) =>
          "#" +
          i +
          " · " +
          item.referenceCode +
          " · " +
          (item.active ? "Aktive" : "Revokuar") +
          " · " +
          item.documentHash +
          " · " +
          item.issuer
      )
      .join("\n")
  );
}
function qualityForms() {
  form(
    "Evidenca e cilësisë",
    product +
      label("reference", "Referenca publike e dokumentit") +
      label("file", "Dokumenti i kontrollit", "file"),
    "Regjistro provën",
    async (d) => {
      const documentHash = ethers.keccak256(new Uint8Array(await d.file.arrayBuffer()));
      return write("QualityAttestation", "issue", hash(d.product), documentHash, d.reference);
    },
    true
  );
  form(
    "Konsulto evidencën e cilësisë",
    product,
    "Shfaq provat",
    async (d) => (await qualitySummary(hash(d.product))).trim() || "Nuk ka prova.",
    true
  );
  form(
    "Revoko evidencën",
    product + label("index", "Indeksi i provës (nga 0)", "number"),
    "Revoko",
    (d) => write("QualityAttestation", "revoke", hash(d.product), Number(d.index)),
    true
  );
}
