# Read-only: asks App Store Connect what state the latest TestFlight builds are in. Logs are public, so no names or emails are printed.
import json, os, time, urllib.request, urllib.error
import jwt
BUNDLE = "com.voidhammer.shatteredrealms"
now = int(time.time())
tok = jwt.encode({"iss": os.environ["I"], "iat": now, "exp": now + 900, "aud": "appstoreconnect-v1"}, os.environ["P"], algorithm="ES256", headers={"kid": os.environ["K"]})
def get(path):
    r = urllib.request.Request("https://api.appstoreconnect.apple.com" + path, headers={"Authorization": "Bearer " + tok})
    try:
        return json.load(urllib.request.urlopen(r))
    except urllib.error.HTTPError as e:
        print("HTTP", e.code, path.split("?")[0], [x.get("title") for x in json.load(e).get("errors", [])]); return {"data": []}
app = get("/v1/apps?filter[bundleId]=" + BUNDLE)["data"][0]["id"]
groups = get(f"/v1/apps/{app}/betaGroups?limit=20")["data"]
for i, g in enumerate(groups):
    a = g["attributes"]; ids = [b["id"] for b in get(f"/v1/betaGroups/{g['id']}/relationships/builds?limit=50")["data"]]; g["b"] = ids
    print("group", i + 1, "internal" if a["isInternalGroup"] else "external", "| all builds automatically:", a.get("hasAccessToAllBuilds"), "| builds:", len(ids))
for b in get(f"/v1/builds?filter[app]={app}&sort=-uploadedDate&limit=4")["data"]:
    a = b["attributes"]; d = get(f"/v1/builds/{b['id']}/buildBetaDetail").get("data") or {}; da = d.get("attributes", {}) if isinstance(d, dict) else {}
    print("build", a["version"], "| uploaded", a["uploadedDate"], "| processing:", a["processingState"], "| internal:", da.get("internalBuildState"), "| external:", da.get("externalBuildState"), "| in groups:", [i + 1 for i, g in enumerate(groups) if b["id"] in g["b"]])
ups = get(f"/v1/apps/{app}/buildUploads?limit=200")["data"]; ups.sort(key=lambda u: int(u["attributes"].get("cfBundleVersion") or 0), reverse=True)
for u in ups[:3]:
    a = u["attributes"]; st = a.get("state") or {}
    print("upload of build", a.get("cfBundleVersion"), "| created", a.get("createdDate"), "| uploaded", a.get("uploadedDate"), "| state:", st.get("state"), "| errors:", st.get("errors"), "| warnings:", [str(w)[:160] for w in st.get("warnings") or []])
