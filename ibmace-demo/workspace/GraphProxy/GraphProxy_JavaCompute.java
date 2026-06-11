import java.io.*;
import java.net.*;

import com.ibm.broker.javacompute.MbJavaComputeNode;
import com.ibm.broker.plugin.*;

public class GraphProxy_JavaCompute extends MbJavaComputeNode {

    @Override
    public void evaluate(MbMessageAssembly assembly) throws MbException {
        MbOutputTerminal out = getOutputTerminal("out");
        MbOutputTerminal fail = getOutputTerminal("failure");

        MbMessage inMessage = assembly.getMessage();
        String requestPath = "/api/graph/stream";
        String queryString = "";
        String method = "GET";

        try {
            // WSInput stores HTTP details under /HTTPInputHeader in the message root
            MbElement inputRoot = inMessage.getRootElement();
            MbElement httpHeader = inputRoot.getFirstElementByPath("/HTTPInputHeader");

            if (httpHeader != null) {
                // Extract original HTTP command: "GET http://host:port/path HTTP/1.1"
                MbElement cmdEl = httpHeader.getFirstElementByPath("X-Original-HTTP-Command");
                if (cmdEl != null && cmdEl.getValue() != null) {
                    String cmd = cmdEl.getValue().toString();
                    String[] parts = cmd.split(" ");
                    if (parts.length >= 2) {
                        method = parts[0];
                        try {
                            URL parsedUrl = new URL(parts[1]);
                            requestPath = parsedUrl.getPath();
                        } catch (Exception e) {
                            // If URL parsing fails, extract path from command directly
                            requestPath = parts[1];
                        }
                    }
                }

                // Extract query string
                MbElement qsEl = httpHeader.getFirstElementByPath("X-Query-String");
                if (qsEl != null && qsEl.getValue() != null) {
                    queryString = qsEl.getValue().toString();
                }
            }

            // Build target URL
            String targetUrl = "http://was:9080" + requestPath;
            if (queryString != null && !queryString.isEmpty()) {
                targetUrl += "?" + queryString;
            }

            // Copy input body for POST/PUT
            byte[] body = null;
            MbElement bodyElement = inputRoot.getFirstElementByPath("/BLOB/BLOB");
            if (bodyElement != null && bodyElement.getValue() != null) {
                body = (byte[]) bodyElement.getValue();
            }

            // Make outbound HTTP request
            URL url = new URL(targetUrl);
            HttpURLConnection conn = (HttpURLConnection) url.openConnection();
            conn.setRequestMethod(method);
            conn.setDoInput(true);
            conn.setConnectTimeout(30000);
            conn.setReadTimeout(86400000); // 24h for SSE

            if (body != null && body.length > 0) {
                conn.setDoOutput(true);
                conn.getOutputStream().write(body);
                conn.getOutputStream().flush();
            }

            int responseCode = conn.getResponseCode();
            InputStream is = responseCode >= 400 ? conn.getErrorStream() : conn.getInputStream();

            // Build output message as BLOB (passthrough, no parsing)
            MbMessage outMessage = new MbMessage();
            MbElement outRoot = outMessage.getRootElement();
            outRoot.createElementAsLastChild(MbBLOB.PARSER_NAME).createElementAsLastChild(
                MbElement.TYPE_NAME_VALUE, "BLOB", readFully(is));

            MbMessageAssembly outAssembly = new MbMessageAssembly(assembly, outMessage);
            out.propagate(outAssembly);

        } catch (Exception e) {
            try {
                MbMessage failMsg = new MbMessage();
                MbElement failRoot = failMsg.getRootElement();
                byte[] errBytes = ("ACE proxy error: " + e.getMessage()).getBytes("UTF-8");
                failRoot.createElementAsLastChild(MbBLOB.PARSER_NAME).createElementAsLastChild(
                    MbElement.TYPE_NAME_VALUE, "BLOB", errBytes);
                MbMessageAssembly failAssembly = new MbMessageAssembly(assembly, failMsg);
                fail.propagate(failAssembly);
            } catch (Exception e2) {
                throw new MbRecoverableException("GraphProxy", "GraphProxy",
                    "Proxy to WAS", "", e2.getMessage(), new Object[]{});
            }
        }
    }

    private static byte[] readFully(InputStream is) throws IOException {
        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        byte[] buffer = new byte[8192];
        int len;
        while ((len = is.read(buffer)) != -1) {
            baos.write(buffer, 0, len);
        }
        is.close();
        return baos.toByteArray();
    }
}
