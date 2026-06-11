# Stage 1: Compile JavaCompute + Package BAR
FROM --platform=linux/amd64 icr.io/appc-dev/ace-server:latest AS builder
USER root

COPY workspace/ /workspace/

# Compile JavaCompute class against ACE runtime JARs
RUN mkdir -p /workspace/GraphProxy/GraphProxy_JavaCompute/classes \
 && /opt/ibm/ace-11/common/jdk/bin/javac \
      -classpath /opt/ibm/ace-11/server/classes/javacompute.jar:/opt/ibm/ace-11/server/classes/jplugin2.jar:/opt/ibm/ace-11/server/classes/jplugininternal.jar:/opt/ibm/ace-11/server/classes/bipbroker.jar:/opt/ibm/ace-11/server/classes/brokerutil.jar \
      -d /workspace/GraphProxy/GraphProxy_JavaCompute/classes \
      /workspace/GraphProxy/GraphProxy_JavaCompute.java

# Build BAR with JAR containing compiled class in application root
# ACE classloader includes JARs at the application level
RUN mkdir -p /bar/META-INF \
 && printf 'Manifest-Version: 1.0\nBar-Name: GraphProxy\nBar-Version: 1.0.0\n' > /bar/META-INF/manifest.mf \
 && cp -r /workspace/GraphProxy /bar/ \
 && mkdir -p /bar/GraphProxy/classes \
 && cp /workspace/GraphProxy/GraphProxy_JavaCompute/classes/GraphProxy_JavaCompute.class /bar/GraphProxy/classes/ \
 && /opt/ibm/ace-11/common/jdk/bin/jar cf /bar/GraphProxy/GraphProxy_JavaCompute.jar \
      -C /workspace/GraphProxy/GraphProxy_JavaCompute/classes \
      GraphProxy_JavaCompute.class \
 && cd /bar \
 && /opt/ibm/ace-11/common/jdk/bin/jar cf /GraphProxy.bar .

# Stage 2: Run ACE server with compiled BAR
FROM --platform=linux/amd64 icr.io/appc-dev/ace-server:latest

USER root
COPY --from=builder /GraphProxy.bar /home/aceuser/bars/GraphProxy.bar
COPY server.conf.yaml /home/aceuser/ace-server/config/server.conf.yaml

RUN source /usr/local/bin/ace_env.sh && \
    mqsibar -a /home/aceuser/bars/GraphProxy.bar -w /home/aceuser/ace-server && \
    chown -R aceuser:aceuser /home/aceuser

USER aceuser
EXPOSE 7800
