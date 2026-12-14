import os, tempfile, unittest, re, json
from pathlib import Path
from werkzeug.security import generate_password_hash

temp=tempfile.TemporaryDirectory()
os.environ["SECRET_KEY"]="test-only-key-"+"x"*40
os.environ["DB_PATH"]=str(Path(temp.name)/"test.db")
os.environ["COOKIE_SECURE"]="0"
from app import app, db

class AppTests(unittest.TestCase):
    def setUp(self):
        with db() as c:
            c.execute("DELETE FROM progress")
            c.execute("DELETE FROM users")
            c.execute("DELETE FROM login_attempts")
            for name in ("alice","bob"):
                c.execute("INSERT INTO users(username,password_hash) VALUES(?,?)",(name,generate_password_hash("Test-password-123")))
        self.a=app.test_client()
        self.b=app.test_client()

    def login(self,client,name):
        resp=client.get("/login")
        token=re.search(rb'name="csrf" value="([^"]+)"',resp.data).group(1).decode()
        resp=client.post("/login",data=dict(username=name,password="Test-password-123",csrf=token))
        self.assertEqual(resp.status_code,302)
        with client.session_transaction() as s: return s["csrf"]

    def test_isolation_and_conflict(self):
        ac=self.login(self.a,"alice")
        bc=self.login(self.b,"bob")
        self.assertEqual(self.a.get("/api/state").json["version"],0)
        payload={"state":{"entries":{"problem:two-sum":{"notes":"Alice only"}}},"version":0}
        response=self.a.put("/api/state",json=payload,headers={"X-CSRF-Token":ac})
        self.assertEqual(response.status_code,200)
        self.assertEqual(self.b.get("/api/state").json["state"],{})
        self.assertEqual(self.a.get("/api/state").json["state"],payload["state"])
        self.assertEqual(self.a.put("/api/state",json=payload,headers={"X-CSRF-Token":ac}).status_code,409)
        self.assertEqual(self.b.put("/api/state",json=payload,headers={"X-CSRF-Token":ac}).status_code,403)
        self.assertEqual(self.b.put("/api/state",json={"state":{"done":{"1":1}},"version":0},headers={"X-CSRF-Token":bc}).status_code,200)
        self.assertEqual(self.a.get("/api/state").json["state"],payload["state"])

    def test_auth_and_escaping(self):
        self.assertEqual(self.a.get("/api/state").status_code,401)
        self.assertEqual(self.a.get("/").status_code,302)
        ac=self.login(self.a,"alice")
        self.a.put("/api/state",json={"state":{"entries":{"x":{"notes":"</script><script>alert(1)</script>"}}},"version":0},headers={"X-CSRF-Token":ac})
        resp=self.a.get("/")
        self.assertEqual(resp.status_code,200)
        self.assertIn(b"const BOOT=",resp.data)
        self.assertNotIn(b"</script><script>alert(1)</script>",resp.data)
        self.assertIn(b"/assets/upgrade.js",resp.data)
        self.assertEqual(self.a.get("/assets/upgrade.js").status_code,200)
        self.assertEqual(self.a.post("/logout",data={"csrf":ac}).status_code,302)
        self.assertEqual(self.a.get("/api/state").status_code,401)

if __name__=="__main__":
    unittest.main()
