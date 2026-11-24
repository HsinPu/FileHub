#!/bin/sh
set -eu

options=vers=3,proto=tcp,mountproto=tcp,port=2049,mountport=2049,nolock,hard,timeo=10,retrans=1,actimeo=0,retry=0
mkdir -p /filehub-full-fixture /mnt/nfs-path /mnt/nfs-held
mount -t tmpfs -o size=1m,uid=1000,gid=1000 filehub-full /filehub-full-fixture
printf 'local fallback must stay hidden\n' > /mnt/nfs-path/local-fallback.log

mount -t nfs -o "$options,ro" exporter:/export /mnt/nfs-path
node tests/system/fixtures/nfs-path-client.mjs initial
mount --bind /mnt/nfs-path /mnt/nfs-held
umount /mnt/nfs-path
node tests/system/fixtures/nfs-path-client.mjs missing

mount -t nfs -o "$options,rw,nosharecache" exporter:/export /mnt/nfs-path
node tests/system/fixtures/nfs-path-client.mjs writable
umount /mnt/nfs-path

# Hold the original superblock so the new mount cannot reuse its device ID.
mount -t nfs -o "$options,ro,nosharecache" exporter:/export /mnt/nfs-path
node tests/system/fixtures/nfs-path-client.mjs remounted
umount /mnt/nfs-path
umount /mnt/nfs-held

mount -t nfs -o "$options,ro" exporter:/export /mnt/nfs
exec node tests/system/fixtures/nfs-client.mjs
