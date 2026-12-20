set -euo pipefail
umask 077
issue() {
 local name=$1 kind=$2 dest=$3 role=$4 host=$5
 if [[ ! -f "$base/$name.secret" ]]; then
   head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n' >"$base/$name.secret"
 fi
 local secret=$(cat "$base/$name.secret")
 if ! fabric-ca-client identity list --id "$name" --tls.certfiles "$ca" >/dev/null 2>&1; then
  fabric-ca-client register --id.name "$name" --id.type "$kind" --id.secret "$secret" --id.attrs "role=$role:ecert" --tls.certfiles "$ca"
 fi
 local url="https://$name:$secret@ca.$org.rx:7054"
 if [[ ! -d "$dest/msp/signcerts" ]]; then
  fabric-ca-client enroll -u "$url" -M "$dest/msp" --tls.certfiles "$ca"
 fi
 cp "$base/msp/config.yaml" "$dest/msp/config.yaml"
 if [[ -n "$host" && ! -s "$dest/tls/server.key" ]]; then
  fabric-ca-client enroll -u "$url" --enrollment.profile tls --csr.hosts "$host,localhost,127.0.0.1" -M "$dest/tls" --tls.certfiles "$ca"
  cp "$dest"/tls/signcerts/* "$dest/tls/server.crt"
  cp "$dest"/tls/keystore/* "$dest/tls/server.key"
  cp "$ca" "$dest/tls/ca.crt"
 fi
}
for org in medical pharmacy depot central orderer; do
 base=/work/runtime/$org
 ca=/work/runtime/ca/$org/ca-cert.pem
 export FABRIC_CA_CLIENT_HOME="$base/registrar"
 mkdir -p "$FABRIC_CA_CLIENT_HOME"
 for retry in {1..60}; do
  if [[ -s "$ca" ]] && fabric-ca-client enroll -u "https://registrar:$BOOTSTRAP@ca.$org.rx:7054" --tls.certfiles "$ca"; then break; fi
  sleep 2
 done
 test -d "$FABRIC_CA_CLIENT_HOME/msp/signcerts"
 mkdir -p "$base/msp/tlscacerts" "$base/msp/cacerts"
 cp "$ca" "$base/msp/tlscacerts/ca.crt"
 cp "$FABRIC_CA_CLIENT_HOME"/msp/cacerts/* "$base/msp/cacerts/"
 file=$(basename "$base"/msp/cacerts/*)
 printf 'NodeOUs:\n  Enable: true\n' >"$base/msp/config.yaml"
 for kind in Client Peer Admin Orderer; do
  printf '  %sOUIdentifier:\n    Certificate: cacerts/%s\n    OrganizationalUnitIdentifier: %s\n' "$kind" "$file" "${kind,,}" >>"$base/msp/config.yaml"
 done
 issue orgadmin admin "$base/users/orgadmin" orgadmin ""
 if [[ $org == orderer ]]; then
  for n in 1 2 3; do issue "node$n" orderer "$base/node$n" orderer "orderer$n.rx"; done
  issue osnadmin client "$base/users/osnadmin" osnadmin localhost
 else
  issue peer peer "$base/peer" peer "peer.$org.rx"
  case "$org" in
   medical) roles=doctor ;;
   pharmacy) roles=pharmacist ;;
   depot) roles=depot ;;
   central) roles="admin auditor" ;;
  esac
  for role in $roles; do issue "user-$role" client "$base/users/$role" "$role" ""; done
 fi
done
if [[ -n "$HOST_USER" ]]; then
 for org in medical pharmacy depot central; do
  base=/work/runtime/$org
  chown "$HOST_USER" "$base" "$base/users" "$base/peer" "$base/peer/tls" "$base/peer/tls/ca.crt"
  for identity in "$base"/users/*; do
   if [[ "$identity" != */orgadmin ]]; then chown -R "$HOST_USER" "$identity"; fi
  done
 done
fi
touch /work/runtime/identities.ready
