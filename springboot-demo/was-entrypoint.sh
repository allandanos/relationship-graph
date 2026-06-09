#!/bin/bash
set -e

# Install WAR into WAS config using wsadmin in local mode (no SSL, no running server needed)
echo "Installing relationship-graph.war into WAS configuration..."
/opt/IBM/WebSphere/AppServer/bin/wsadmin.sh \
    -lang jython \
    -conntype NONE \
    -f /work/deploy_app.py

echo "Starting WAS server (app will deploy on startup)..."
exec /work/start_server.sh
