# الملف الرئيسي لتطبيق فلاسك
import os
import time
from functools import wraps
from flask import Flask, request, jsonify, render_template
from supabase import create_client, Client
from dotenv import load_dotenv

# تحميل متغيرات البيئة من ملف .env
load_dotenv()

# إعداد تطبيق فلاسك مع تحديد مجلدات القوالب والملفات الثابتة
app = Flask(__name__, template_folder='templates', static_folder='static')

# --- الإعدادات ---
# إعداد عميل Supabase
url: str = os.environ.get("SUPABASE_URL")
key: str = os.environ.get("SUPABASE_KEY")
supabase: Client = create_client(url, key)

# --- نظام التحقق من الصلاحيات (Admin Decorator) ---
def admin_required(f):
    @wraps(f)
    def decorated_function(*args, **kwargs):
        # في تطبيق حقيقي، يتم التحقق من المستخدم عبر JWT في الـ Headers
        # هنا، سنقوم بمحاكاة ذلك بالتحقق من وجود header معين
        if request.headers.get("X-User-Role") != "admin":
            return jsonify({"error": "Admin access required"}), 403
        return f(*args, **kwargs)
    return decorated_function

# --- واجهات برمجة التطبيقات (APIs) ---

@app.route("/")
def home():
    """عرض الواجهة الأمامية الرئيسية."""
    return render_template("index.html")

# === واجهات إدارة المشاريع ===

@app.route("/api/projects", methods=["GET"])
def get_projects():
    """جلب قائمة بجميع المشاريع."""
    try:
        projects = supabase.table("projects").select("*").order("created_at", desc=True).execute()
        return jsonify(projects.data)
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route("/api/projects", methods=["POST"])
@admin_required
def create_project():
    """إنشاء مشروع جديد (محمي للمدير)."""
    data = request.get_json()
    if not data or not data.get("name"):
        return jsonify({"error": "اسم المشروع مطلوب"}), 400

    try:
        project = supabase.table("projects").insert({
            "name": data.get("name"),
            "description": data.get("description")
        }).execute()

        return jsonify(project.data[0]), 201
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# === واجهات إدارة العينات الصوتية ===

@app.route("/api/projects/<int:project_id>/samples", methods=["POST"])
@admin_required
def upload_sample(project_id):
    """رفع عينة صوتية ونصها لمشروع معين (محمي للمدير)."""
    if 'audio' not in request.files or 'transcript' not in request.form:
        return jsonify({"error": "ملف الصوت والنص المقابل له مطلوبان"}), 400

    file = request.files['audio']
    transcript = request.form['transcript']

    if file.filename == '':
        return jsonify({"error": "لم يتم اختيار ملف"}), 400

    try:
        file_name = f"project_{project_id}_sample_{int(time.time())}.wav"

        # رفع الملف إلى Supabase Storage
        supabase.storage.from_("audio_samples").upload(file_name, file.read())

        # حفظ بيانات العينة في قاعدة البيانات
        sample_data = {
            "project_id": project_id,
            "storage_path": file_name,
            "transcript": transcript
        }
        supabase.table("audio_samples").insert(sample_data).execute()

        return jsonify({"message": "تم رفع العينة بنجاح", "file_name": file_name}), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# === واجهات الذكاء الاصطناعي (محاكاة) ===

@app.route("/api/projects/<int:project_id>/train", methods=["POST"])
@admin_required
def train_project(project_id):
    """
    محاكاة لبدء عملية التدريب (محمي للمدير).
    في الواقع، هذه العملية ستكون طويلة وتعمل في الخلفية (e.g., using Celery).
    """
    try:
        # محاكاة: تغيير حالة المشروع إلى "training" ثم إلى "ready"
        supabase.table("projects").update({"status": "training"}).eq("id", project_id).execute()
        # في تطبيق حقيقي، ستكون هناك فترة انتظار طويلة هنا
        supabase.table("projects").update({"status": "ready"}).eq("id", project_id).execute()

        return jsonify({"message": f"Project {project_id} training completed (mocked)."}), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route("/api/generate-speech", methods=["POST"])
def generate_speech():
    """
    محاكاة لتوليد الكلام من نص باستخدام مشروع معين.
    لا يتم استدعاء نموذج الذكاء الاصطناعي الفعلي بسبب مشاكل التوافق.
    """
    data = request.get_json()
    if not data or not data.get("text") or not data.get("project_id"):
        return jsonify({"error": "معرف المشروع والنص مطلوبان"}), 400

    project_id = data.get("project_id")
    text_input = data.get("text")

    try:
        # التحقق من أن المشروع جاهز
        project = supabase.table("projects").select("status").eq("id", project_id).single().execute()
        if project.data['status'] != 'ready':
            return jsonify({"error": "المشروع غير جاهز لتوليد الصوت"}), 400

        # محاكاة: إرجاع مسار ملف وهمي بدلاً من إنشاء ملف حقيقي
        mock_file_name = f"generated_audio_{int(time.time())}.wav"

        # في التطبيق الحقيقي:
        # 1. استدعاء مكتبة TTS لتوليد الصوت.
        # 2. رفع الملف الناتج إلى Supabase Storage في حاوية "generated_audio".
        # 3. حفظ بيانات الملف في جدول "generated_audio".

        return jsonify({
            "message": "Speech generated successfully (mocked).",
            "audio_url": f"https://your-supabase-url/storage/v1/object/public/generated_audio/{mock_file_name}"
        }), 200

    except Exception as e:
        return jsonify({"error": str(e)}), 500

# --- تشغيل التطبيق ---
if __name__ == "__main__":
    # يعمل على منفذ مختلف لتجنب التعارض مع أي تطبيقات أخرى
    app.run(debug=True, port=5001)