import os, tempfile, unittest
from unittest.mock import patch, MagicMock

tmp=tempfile.TemporaryDirectory()
os.environ["NEXUS_DATA"]=tmp.name
from app import app,engine

class Tests(unittest.TestCase):
    def setUp(self):
        self.client=app.test_client()
        self.headers={"X-Nexus":"1","Host":"127.0.0.1"}
        r=self.client.post("/api/auth/register",json={"username":"testuser","password":"secret123"},headers=self.headers)
        if r.status_code==409:
            self.client.post("/api/auth/login",json={"username":"testuser","password":"secret123"},headers=self.headers)

    def test_guard(self):
        for h in [{"Host":"127.0.0.1"},dict(self.headers,Origin="https://example.com")]:
            self.assertEqual(self.client.get("/api/chats",headers=h).status_code,403)
        self.assertEqual(self.client.post("/api/open",json={"name":"cmd"},headers=self.headers).status_code,400)

    def test_retry(self):
        c,h=self.client,self.headers
        key=c.post("/api/chats",headers=h).json["id"]
        path="/api/chat/"+key
        payload={"text":"hello","model":"fake"}
        with patch("app.requests.post") as post:
            from requests import ConnectionError
            post.side_effect=ConnectionError()
            self.assertIn(b"Cannot reach Ollama",c.post(path,json=payload,headers=h).data)
            post.side_effect=None
            post.return_value.__enter__.return_value.iter_lines.return_value=[b'{"message":{"content":"Hi"},"done":true}']
            self.assertIn(b'"done": true',c.post(path,json=dict(payload,retry=True),headers=h).data)
            self.assertEqual(len(c.get("/api/chats",headers=h).json[0]["messages"]),2)
        c.delete("/api/chats/"+key,headers=h)

    def test_conversation(self):
        h=self.headers
        c=self.client
        key=c.post("/api/chats",headers=h).json["id"]
        with patch("app.requests.post") as post:
            res=post.return_value.__enter__.return_value
            res.iter_lines.return_value=[b'{"message":{"content":"Hi"},"done":true}']
            for _ in range(2):
                stream=c.post("/api/chat/"+key,json={"text":"hello","model":"fake"},headers=h)
                self.assertIn(b'"done": true',stream.data)
            self.assertEqual(len(post.call_args.kwargs["json"]["messages"]),4)
        path="/api/chats/"+key
        c.patch(path,json={"title":"Test"},headers=h)
        row=c.get("/api/chats",headers=h).json[0]
        self.assertEqual(row["title"],"Test")
        self.assertEqual(len(row["messages"]),4)
        c.delete(path,headers=h)
        self.assertEqual(c.get("/api/chats",headers=h).json,[])

    def test_safe_url(self):
        from app import safe_url
        self.assertEqual(safe_url("https://en.wikipedia.org/wiki/India"),"https://en.wikipedia.org/wiki/India")
        self.assertEqual(safe_url("javascript:alert(1)"),"")
        self.assertEqual(safe_url("file:///C:/Windows/win.ini"),"")

    def test_web_search_chat(self):
        c,h=self.client,self.headers
        key=c.post("/api/chats",headers=h).json["id"]
        sample_sources=[{"title":"India","url":"https://en.wikipedia.org/wiki/India","type":"Wikipedia"}]
        def fake_stream(_q):
            yield ("step",{"label":"Wikipedia","status":"done","detail":"1 found","ms":12})
            yield ("result",("[Wikipedia: India]\nIndia is a country in South Asia.",sample_sources,""))
        with patch("app.web_lookup_stream",side_effect=fake_stream) as lookup, \
             patch("app.requests.post") as post:
            res=post.return_value.__enter__.return_value
            res.iter_lines.return_value=[b'{"message":{"content":"India is in South Asia."},"done":true}']
            stream=c.post("/api/chat/"+key,json={"text":"Tell me about India","model":"fake","web":True},headers=h)
            self.assertIn(b'"sources":',stream.data)
            self.assertIn(b'"step":',stream.data)
            self.assertIn(b'"metrics":',stream.data)
            self.assertIn(b'"done": true',stream.data)
            lookup.assert_called_once_with("Tell me about India")
            sys_msg=post.call_args.kwargs["json"]["messages"][0]["content"]
            self.assertIn("[Wikipedia: India]",sys_msg)
            self.assertIn("Current date:",sys_msg)
        saved=c.get("/api/chats",headers=h).json[0]["messages"][1]
        self.assertEqual(saved["sources"],sample_sources)
        self.assertEqual(len(saved["steps"]),1)
        self.assertIn("tok_per_sec",saved["metrics"])
        c.delete("/api/chats/"+key,headers=h)

    def test_monitor_endpoint(self):
        r=self.client.get("/api/monitor",headers=self.headers)
        self.assertEqual(r.status_code,200)
        d=r.json
        for k in ("cpu","ram","disk","net_up_kbps","net_down_kbps","processes","alerts","timestamp"):
            self.assertIn(k,d)
        self.assertIsInstance(d["processes"],list)

    def test_decode_image_payload(self):
        import base64
        from app import decode_image_payload
        sample=base64.b64encode(b"fakejpegdata").decode("ascii")
        mime,b64=decode_image_payload("data:image/jpeg;base64,"+sample)
        self.assertEqual(mime,"image/jpeg")
        self.assertEqual(b64,sample)
        with self.assertRaises(ValueError):
            decode_image_payload("data:image/svg+xml;base64,"+sample)

    def test_gemini_provider_stream(self):
        c,h=self.client,dict(self.headers,**{"X-Gemini-Key":"test-key-123"})
        key=c.post("/api/chats",headers=h).json["id"]
        with patch("app.requests.post") as post:
            res=post.return_value.__enter__.return_value
            res.ok=True
            res.iter_lines.return_value=[
                'data: {"candidates":[{"content":{"parts":[{"text":"Hello from Gemini"}]}}]}',
                'data: {"candidates":[{"finishReason":"STOP"}]}',
            ]
            stream=c.post("/api/chat/"+key,json={"text":"hi","model":"gemini-2.5-flash","provider":"gemini"},headers=h)
            self.assertIn(b"Hello from Gemini",stream.data)
            self.assertIn(b'"done": true',stream.data)
            sent_headers=post.call_args.kwargs["headers"]
            self.assertEqual(sent_headers["x-goog-api-key"],"test-key-123")
        c.delete("/api/chats/"+key,headers=h)

    def test_openai_compat_provider_stream(self):
        c,h=self.client,dict(self.headers,**{"X-Api-Key":"gsk-test"})
        key=c.post("/api/chats",headers=h).json["id"]
        with patch("app.requests.post") as post:
            res=post.return_value.__enter__.return_value
            res.ok=True
            res.iter_lines.return_value=[
                'data: {"choices":[{"delta":{"content":"Hello from Groq"}}]}',
                'data: [DONE]',
            ]
            stream=c.post("/api/chat/"+key,json={"text":"hi","model":"llama-3.3-70b-versatile","provider":"groq"},headers=h)
            self.assertIn(b"Hello from Groq",stream.data)
            self.assertIn(b'"done": true',stream.data)
            self.assertEqual(post.call_args.kwargs["headers"]["Authorization"],"Bearer gsk-test")
        c.delete("/api/chats/"+key,headers=h)

    def test_model_pull_stream(self):
        with patch("app.requests.post") as post:
            res=post.return_value.__enter__.return_value
            res.ok=True
            res.iter_lines.return_value=['{"status":"pulling manifest"}','{"status":"success"}']
            r=self.client.post("/api/models/pull",json={"name":"qwen2.5:3b"},headers=self.headers)
            self.assertEqual(r.status_code,200)
            self.assertIn(b'"status": "success"',r.data)

    def test_official_site_and_open_url(self):
        r=self.client.post("/api/official",json={"query":"open github.com"},headers=self.headers)
        self.assertEqual(r.status_code,200)
        self.assertEqual(r.json["type"],"Official")
        self.assertEqual(r.json["url"],"https://github.com")
        self.assertEqual(self.client.post("/api/open_url",json={"url":"javascript:alert(1)"},headers=self.headers).status_code,400)
        with patch("app.webbrowser.open") as wb:
            r2=self.client.post("/api/open_url",json={"url":"https://github.com"},headers=self.headers)
            self.assertEqual(r2.status_code,200)
            wb.assert_called_once_with("https://github.com")

    def test_auth_flow(self):
        anon=app.test_client()
        self.assertEqual(anon.get("/api/chats",headers=self.headers).status_code,401)
        self.assertEqual(anon.post("/api/auth/login",json={"username":"testuser","password":"wrong"},headers=self.headers).status_code,401)
        self.assertEqual(anon.post("/api/auth/register",json={"username":"testuser","password":"secret123"},headers=self.headers).status_code,409)
        self.assertEqual(anon.post("/api/auth/login",json={"username":"testuser","password":"secret123"},headers=self.headers).status_code,200)
        self.assertEqual(anon.get("/api/auth/me",headers=self.headers).json["user"]["username"],"testuser")
        self.assertEqual(anon.post("/api/auth/logout",headers=self.headers).status_code,200)
        self.assertEqual(anon.get("/api/chats",headers=self.headers).status_code,401)

def tearDownModule():
    engine.dispose()
    tmp.cleanup()
if __name__=="__main__": unittest.main()
