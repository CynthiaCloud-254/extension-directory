import http.server
import socketserver
import json
import urllib.request
import subprocess
import re
import sys

PORT = 8000

def get_phone_gateway_ip():
    """Scans local adapters via ipconfig to find the desk phone's bridge IP"""
    try:
        result = subprocess.check_output("ipconfig", shell=True).decode('utf-8')
        gateways = re.findall(r"Default Gateway . . . . . . . . . : ([\d\.]+)", result)
        valid_gateways = [g for g in gateways if g and g != "0.0.0.0"]
        if valid_gateways:
            return valid_gateways[0]
    except Exception:
        pass
    return "10.0.1.19" # Safe fallback

PHONE_IP = get_phone_gateway_ip()

class CountyVoipRouter(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        # Keeps original direct routing intact
        if self.path == '/' or self.path == '':
            self.path = '/directory.html'
        return super().do_GET()

    def do_POST(self):
        if self.path == '/dial':
            content_length = int(self.headers['Content-Length'])
            post_data = self.rfile.read(content_length)
            try:
                payload = json.loads(post_data.decode('utf-8'))
                extension = payload.get('extension', '')
                
                # Forwarding payload directly up the physical Ethernet link
                hardware_url = f"http://{PHONE_IP}/cgi-bin/ConfigManApp.com?key=Dial:{extension}"
                print(f"[MESH] Routing Dial command to Local Phone Link Gateway ({PHONE_IP}) for Ext: {extension}")
                
                response = urllib.request.urlopen(hardware_url, timeout=3)
                self.send_response(200)
                self.send_header('Content-Type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({"status": "success"}).encode('utf-8'))
            except Exception as e:
                print(f"[LINK ERROR] Cable routing timeout: {e}")
                self.send_response(500)
                self.end_headers()
        else:
            self.send_error(404, "Endpoint Not Found")

socketserver.TCPServer.allow_reuse_address = True
print("==================================================")
print(f" Kisii County Government VoIP Server Running!")
print(f"👉 CLICK THIS LINK: http://localhost:{PORT}")
print("==================================================")

with socketserver.TCPServer(("", PORT), CountyVoipRouter) as httpd:
    httpd.serve_forever()