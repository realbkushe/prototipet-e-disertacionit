source scripts/common.sh
for org in "${orgs[@]}"; do
 asOrg "$org"
 if ! peer channel list | grep -q "$channel"; then retry peer channel join -b runtime/genesis.block; fi
 retry peer channel getinfo -c "$channel"
done
touch runtime/channel.ready
