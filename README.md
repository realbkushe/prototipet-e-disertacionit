# Nisja e tri prototipeve

- [AL-Delivery](./AL-Delivery/) — transferimi dhe kthimi i produkteve në Ethereum Sepolia.
- [BeeTraceability](./BeeTraceability/) — gjurmueshmëria e produkteve të bletarisë në VeChainThor Testnet.
- [Receta elektronike](./E-Prescription/) — administrimi i ciklit të recetës në Hyperledger Fabric.

Mënyra kryesore e ekzekutimit përdor rrjetin e parashikuar për secilin prototip. Kur rrjeti përkatës ose llogaritë e testimit nuk janë në dispozicion, prototipet mund të hapen në mjedisin lokal të paketës.

## Përgatitja e paketës

Për të filluar, nevojiten **Node.js**, **npm** dhe lidhje me internetin për instalimin e bibliotekave. Pas ekstraktimit të ZIP-it ose klonimit të depos, hapni terminalin në dosjen kryesore, ku gjenden `package.json` dhe `Start-Prototypes.cmd`. Në Windows PowerShell, instalimi kryhet me komandat e mëposhtme.

```powershell
npm.cmd ci --ignore-scripts --no-audit --no-fund
npm.cmd run setup
```

Në Bash përdoret `npm` në vend të `npm.cmd`. Instalimi kryhet një herë në mjedisin ku do të nisen aplikacionet. Skedarët `.env`, çelësat privatë dhe kodet e aksesit mbahen në kompjuterin ku kryhet konfigurimi.

## Mënyra 1 — Nisja në rrjetet përkatëse

### AL-Delivery në Ethereum Sepolia

1. **Përgatitja e portofolit.** Në shfletuesin ku do të hapet prototipi, MetaMask duhet të jetë aktiv si shtesë. Te lista e rrjeteve mund të aktivizohet **Show test networks** dhe të përzgjidhet **Sepolia**. Llogaria që vendos kontratat dhe llogaritë që kryejnë transaksione duhet të kenë ETH testues në Sepolia.

2. **Konfigurimi dhe vendosja e kontratave.** Nëse kontratat po vendosen për herë të parë, nga dosja `AL-Delivery` ekzekutohet `npm.cmd run setup:network` për të krijuar skedarin `.env`. Në të, `SEPOLIA_RPC_URL` merr adresën e shërbimit që lidh skriptin me Sepolia dhe `DEPLOYER_KEY` merr çelësin privat të një llogarie të dedikuar për testim. Adresa e kësaj llogarie regjistrohet si operatori qendror. Pas plotësimit të skedarit, përdoren komandat e mëposhtme.

   ```powershell
   npm.cmd run deploy
   npm.cmd start
   ```

   Skripti ruan adresat e kontratave në `deployment/sepolia.json`. Nëse kontratat janë vendosur më parë dhe përputhen me këtë version të prototipit, aplikacioni mund të niset me `npm.cmd start`. Adresat e një vendosjeje ekzistuese mund të plotësohen te **Konfigurimi i rrjetit**.

3. **Lidhja e ndërfaqes me MetaMask.** Me konfigurimin e parazgjedhur, [AL-Delivery hapet në portën 4101](http://127.0.0.1:4101). Nga butoni **Lidh portofolin · Sepolia**, MetaMask kërkon miratimin e lidhjes. Pasi miratohet, ndërfaqja merr automatikisht adresën publike të llogarisë së zgjedhur. Me llogarinë e operatorit mund të hapet **Administrimi**, ku regjistrohen adresat publike të bizneseve dhe caktohen sasitë fillestare të inventarit.

### BeeTraceability në VeChainThor Testnet

1. **Përgatitja e portofolit.** Në shtesën VeWorld përzgjidhet **Testnet**. Për konfigurimin nevojiten adresat publike të prodhuesit dhe shitësit. Llogaria e vendosjes dhe llogaritë që dërgojnë transaksione duhet të kenë VTHO testues për tarifat.

2. **Konfigurimi i aplikacionit.** Nga dosja `BeeTraceability`, komanda `npm.cmd run setup:network` krijon skedarin `.env`. Në të plotësohen `DEPLOYER_KEY` me çelësin privat të llogarisë së dedikuar të vendosjes dhe `PRODUCER_ADDRESS` e `SELLER_ADDRESS` me adresat publike të roleve. Skripti gjeneron edhe `DATA_KEY` për ruajtjen e përmbajtjes dhe `PRODUCER_TOKEN` për aksesin te shërbimi i prodhuesit. Për përdorim në të njëjtin kompjuter, `PUBLIC_URL` mund të mbetet `http://127.0.0.1:4102`. Kjo adresë përdoret edhe në lidhjen e kodit QR.

3. **Vendosja e kontratave dhe nisja.** Nga e njëjta dosje mund të ekzekutohen komandat e mëposhtme.

   ```powershell
   npm.cmd run deploy
   npm.cmd start
   ```

   Skripti ruan adresat në `blockchain/deployment/vechain-testnet.json` dhe autorizon llogaritë e prodhuesit dhe shitësit të përcaktuara në `.env`. Kur përdoret një vendosje ekzistuese e përputhshme, aplikacioni mund të niset drejtpërdrejt dhe adresat të plotësohen te **Konfigurimi i rrjetit**.

4. **Lidhja e ndërfaqes me VeWorld.** Me konfigurimin e parazgjedhur, [BeeTraceability hapet në portën 4102](http://127.0.0.1:4102). Butoni **Lidh VeWorld** lidh adresën e llogarisë së zgjedhur në portofol. Për funksionet e përgatitjes dhe ruajtjes së të dhënave, prodhuesi mund të vendosë `PRODUCER_TOKEN` te **Lidhja e prodhuesit**. Konfigurimi fillestar i të dhënave mund të bëhet te **Kosheret**, ku regjistrohen bletorja, kosheret dhe burimet e autorizuara.

### Receta elektronike në Hyperledger Fabric

1. **Përgatitja e mjedisit.** Rrjeti ngrihet me **Docker Compose** dhe skriptet ekzekutohen në **Bash**. Në Windows mund të përdoret WSL2 me integrimin e Docker Desktop të aktivizuar për shpërndarjen Linux. Node.js, npm dhe varësitë e paketës duhet të jenë të disponueshme në mjedisin ku do të kryhet nisja.

2. **Nisja e rrjetit dhe e aplikacionit.** Nga dosja `E-Prescription`, komanda `npm run setup` krijon skedarin `.env` me kodet e aksesit të roleve. Ky hap nevojitet në konfigurimin e parë. Pasi Docker të jetë aktiv, rrjeti dhe ndërfaqja mund të nisen me komandat e mëposhtme.

   ```bash
   npm run network:up
   npm start
   ```

   `network:up` përgatit identitetet, krijon kanalin `prescriptionchannel` dhe vendos *chaincode*-in `eprescription`. Komanda `npm start` ekzekutohet pasi nisja e rrjetit të ketë përfunduar me sukses.

3. **Hyrja në ndërfaqe.** Me konfigurimin e parazgjedhur, [receta elektronike hapet në portën 4103](http://127.0.0.1:4103). Te **Lidh identitetin** mund të përdoret kodi i rolit nga `.env`. Vlera e `ADMIN_TOKEN` hap ndërfaqen administrative dhe vlera e `DOCTOR_TOKEN` hap ndërfaqen e mjekut. Shërbimi i integrimit përdor certifikatën përkatëse të Fabric për veprimet që kërkon secili rol. Për provat përdoren të dhëna fiktive.

Aplikacioni mund të ndalet me `Ctrl+C`. Rrjeti Fabric mund të mbyllet nga e njëjta dosje me `npm run network:down`.

## Mënyra 2 — Nisja e provës lokale

Në Windows mund të hapet **`Start-Prototypes.cmd`** nga dosja kryesore. Nëse varësitë janë instaluar, e njëjta nisje mund të bëhet nga terminali me `npm.cmd run local` në PowerShell ose `npm run local` në Bash. Terminali qëndron hapur gjatë përdorimit. Adresat shfaqen pasi shërbimet të jenë gati. Kur një portë e parazgjedhur është e zënë, nisësi zgjedh një portë të lirë dhe shfaq adresën e re.

| Prototipi | Lidhja në provën lokale |
|---|---|
| **AL-Delivery** | Nga lista mund të zgjidhet operatori qendror ose një nga bizneset e parapërgatitura. Butoni **Lidh llogarinë lokale** aktivizon llogarinë e zgjedhur. |
| **BeeTraceability** | Prodhuesi, shitësi dhe administratori mund të zgjidhen nga lista e llogarive lokale. Kontratat dhe konfigurimi fillestar i koshereve përgatiten gjatë nisjes. |
| **Receta elektronike** | Roli mund të zgjidhet drejtpërdrejt nga ndërfaqja. Identitetet e provës përgatiten gjatë nisjes dhe aplikacioni mund të hapet pa ngritur Docker ose Fabric. |

Nëse dëshironi të kontrolloni automatikisht funksionimin e paketës, mund të hapni një terminal të dytë në dosjen kryesore dhe të ekzekutoni `npm.cmd run verify:local`, ose `npm run verify:local` në Bash. Komanda përdor adresat e sesionit aktiv dhe krijon të dhëna prove për kontrollet funksionale.

Në provën lokale, AL-Delivery dhe BeeTraceability ekzekutojnë kontratat Solidity në mjedise EVM, ndërsa prototipi i recetës elektronike ekzekuton logjikën e *chaincode*-it me të dhëna në memorie. Prova në rrjetet përkatëse nevojitet për të verifikuar konfirmimin e transaksioneve në Sepolia dhe VeChainThor, si edhe miratimin ndërmjet organizatave në Fabric.
