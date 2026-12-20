set -euo pipefail
umask 077
cd "$(dirname "$0")/.."

valid_number() {
  [[ "$1" =~ ^([2-9]|[1-9][0-9]{1,5})$ ]]
}

participant_org() {
  case "$1" in
    doctor) printf '%s' medical ;;
    pharmacist) printf '%s' pharmacy ;;
    *) return 1 ;;
  esac
}

enroll_participant() {
  local role="$1" number="$2" org
  org=$(participant_org "$role")
  local runtime="/work/runtime/$org"
  local ca="/work/runtime/ca/$org/ca-cert.pem"
  local endpoint="ca.$org.rx:7054"
  local url="https://$endpoint"
  local username="user-$role-$number"
  local destination="$runtime/users/$role-$number"
  local secret_file="$runtime/$username.secret"
  export FABRIC_CA_CLIENT_HOME="$runtime/registrar"

  if [[ ! -s "$ca" || ! -d "$FABRIC_CA_CLIENT_HOME/msp/signcerts" ]]; then
    echo "Nisni fillimisht rrjetin dhe autoritetin CA për $org." >&2
    exit 1
  fi
  if [[ ! -d "$destination/msp/signcerts" || ! -d "$destination/msp/keystore" ]]; then
    if [[ -e "$destination/msp" ]]; then
      echo "U gjet një identitet i paplotë në $destination/msp." >&2
      exit 1
    fi
    if [[ ! -s "$secret_file" ]]; then
      head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n' >"$secret_file"
    fi
    local secret
    secret=$(cat "$secret_file")
    local -a ca_args=(-u "$url" --tls.certfiles "$ca")
    if ! fabric-ca-client identity list --id "$username" "${ca_args[@]}" >/dev/null 2>&1; then
      local -a registration=(--id.name "$username" --id.type client --id.secret "$secret" --id.attrs "role=$role:ecert")
      fabric-ca-client register "${ca_args[@]}" "${registration[@]}"
    fi
    local staged
    mkdir -p "$destination"
    staged=$(mktemp -d "$destination/.enroll-XXXXXX")
    fabric-ca-client enroll -u "https://$username:$secret@$endpoint" -M "$staged/msp" --tls.certfiles "$ca"
    cp "$runtime/msp/config.yaml" "$staged/msp/config.yaml"
    mv "$staged/msp" "$destination/msp"
    rmdir "$staged"
  fi
  chown -R "${HOST_USER:?}" "$destination"
}

if [[ "${1:-}" == "--enroll" ]] && [[ "$#" == 3 ]] && participant_org "$2" >/dev/null && valid_number "$3"; then
  enroll_participant "$2" "$3"
  exit 0
fi

if [[ "$#" != 2 ]] || ! participant_org "${1:-}" >/dev/null || ! valid_number "${2:-}"; then
  echo "Përdorimi nga E-Prescription: npm run doctor:add -- 2 ose npm run pharmacist:add -- 2" >&2
  exit 1
fi
if [[ ! -s runtime/bootstrap || ! -f runtime/identities.ready || ! -f ../.env ]]; then
  echo "Nga E-Prescription ekzekutoni fillimisht npm run setup dhe npm run network:up." >&2
  exit 1
fi
lock=runtime/.participant-provision
if ! mkdir "$lock"; then
  echo "Nuk u hap dot kyçi për konfigurimin e identiteteve: $lock" >&2
  exit 1
fi
trap 'rmdir "$lock"' EXIT
export BOOTSTRAP=$(cat runtime/bootstrap)
options=(--rm --no-deps -e "HOST_USER=$(id -u):$(id -g)" --entrypoint bash)
docker compose -p prescription -f compose/compose-ca.yaml run "${options[@]}" enrollment scripts/addParticipant.sh --enroll "$1" "$2"
node ../integration/addParticipantToken.js "$1" "$2"
