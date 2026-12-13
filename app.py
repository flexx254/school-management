import os
from functools import wraps
from flask import Flask, render_template, request, redirect, url_for, session, flash, abort
from supabase import create_client

app = Flask(__name__)
app.secret_key = os.environ["SECRET_KEY"]
SCHOOL = os.environ.get("SCHOOL_NAME", "Greenfield Academy")
sb = create_client(os.environ["SUPABASE_URL"], os.environ["SUPABASE_SERVICE_KEY"])
auth_sb = create_client(os.environ["SUPABASE_URL"], os.environ.get("SUPABASE_ANON_KEY", os.environ["SUPABASE_SERVICE_KEY"]))

RES = {
    "students": {"title": "Students", "fields": ["full_name", "grade", "guardian_phone", "email"], "order": "full_name", "desc": False},
    "teachers": {"title": "Teachers", "fields": ["full_name", "subject", "email", "phone"], "order": "full_name", "desc": False},
    "classes": {"title": "Classes", "fields": ["name", "teacher", "room", "schedule"], "order": "name", "desc": False},
    "announcements": {"title": "News", "fields": ["title", "body"], "order": "created_at", "desc": True},
}

@app.context_processor
def inject():
    return {"school": SCHOOL, "res_map": RES, "user": session.get("user")}

def admin_required(f):
    @wraps(f)
    def wrap(*a, **k):
        if not session.get("user"):
            return redirect(url_for("login"))
        return f(*a, **k)
    return wrap

def rows(table, limit=None):
    c = RES[table]
    q = sb.table(table).select("*").order(c["order"], desc=c["desc"])
    if limit:
        q = q.limit(limit)
    return q.execute().data

# ---------- public ----------
@app.route("/")
def home():
    return render_template("home.html", news=rows("announcements", 3), teachers=rows("teachers", 4))

@app.route("/news")
def news():
    return render_template("news.html", news=rows("announcements"))

@app.route("/about")
def about():
    return render_template("about.html")

# ---------- auth ----------
@app.route("/login", methods=["GET", "POST"])
def login():
    if request.method == "POST":
        email = request.form["email"].strip().lower()
        try:
            auth_sb.auth.sign_in_with_password({"email": email, "password": request.form["password"]})
            ok = sb.table("profiles").select("role").eq("email", email).execute().data
            if ok:
                session["user"] = email
                return redirect(url_for("dashboard"))
            flash("This account is not authorised for the staff area.")
        except Exception:
            flash("Email or password is incorrect.")
    return render_template("login.html")

@app.route("/logout")
def logout():
    session.clear()
    return redirect(url_for("home"))

# ---------- admin ----------
@app.route("/admin")
@admin_required
def dashboard():
    counts = {t: sb.table(t).select("id", count="exact").execute().count for t in RES}
    return render_template("dash.html", counts=counts)

@app.route("/admin/<res>")
@admin_required
def list_view(res):
    if res not in RES: abort(404)
    q = request.args.get("q", "").lower()
    data = rows(res)
    if q:
        data = [r for r in data if q in " ".join(str(v) for v in r.values()).lower()]
    return render_template("list.html", res=res, cfg=RES[res], data=data, q=q)

@app.route("/admin/<res>/new", methods=["GET", "POST"])
@app.route("/admin/<res>/<int:rid>/edit", methods=["GET", "POST"])
@admin_required
def form_view(res, rid=None):
    if res not in RES: abort(404)
    cfg = RES[res]
    row = sb.table(res).select("*").eq("id", rid).single().execute().data if rid else {}
    if request.method == "POST":
        data = {f: request.form.get(f, "").strip() for f in cfg["fields"]}
        if rid: sb.table(res).update(data).eq("id", rid).execute()
        else: sb.table(res).insert(data).execute()
        flash("Saved.")
        return redirect(url_for("list_view", res=res))
    return render_template("form.html", res=res, cfg=cfg, row=row)

@app.route("/admin/<res>/<int:rid>/delete", methods=["POST"])
@admin_required
def delete(res, rid):
    if res not in RES: abort(404)
    sb.table(res).delete().eq("id", rid).execute()
    flash("Deleted.")
    return redirect(url_for("list_view", res=res))
