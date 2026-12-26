#!/bin/sh
# Applies the settings of Logto, then stays there for the commands of the Hub, doing nothing.
set -eu
rm -f /tmp/ready
coreloom-accounts start
touch /tmp/ready
exec sleep infinity
