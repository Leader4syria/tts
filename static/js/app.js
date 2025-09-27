document.addEventListener('DOMContentLoaded', () => {

    // --- عناصر واجهة المستخدم ---
    // قسم المستخدم
    const projectSelect = document.getElementById('project-select');
    const textInput = document.getElementById('text-input');
    const generateSpeechBtn = document.getElementById('generate-speech-btn');
    const generatedAudioContainer = document.getElementById('generated-audio-container');
    const generatedAudioPlayer = document.getElementById('generated-audio-player');

    // قسم المدير
    const createProjectBtn = document.getElementById('create-project-btn');
    const projectNameInput = document.getElementById('project-name');
    const projectDescriptionInput = document.getElementById('project-description');
    const adminProjectsContainer = document.getElementById('admin-projects-container');

    // --- متغيرات الحالة ---
    // في تطبيق حقيقي، ستأتي هذه من نظام مصادقة
    const ADMIN_HEADERS = { 'Content-Type': 'application/json', 'X-User-Role': 'admin' };
    const USER_HEADERS = { 'Content-Type': 'application/json' };

    // --- الوظائف الأساسية ---

    /**
     * جلب جميع المشاريع من الواجهة الخلفية وتحديث واجهة المستخدم
     */
    async function fetchAndRenderProjects() {
        try {
            const response = await fetch('/api/projects');
            if (!response.ok) throw new Error('فشل جلب المشاريع');

            const projects = await response.json();

            // مسح القوائم الحالية
            projectSelect.innerHTML = '';
            adminProjectsContainer.innerHTML = '';

            // ملء قائمة اختيار المستخدم بالمشاريع الجاهزة فقط
            projects.filter(p => p.status === 'ready').forEach(project => {
                const option = document.createElement('option');
                option.value = project.id;
                option.textContent = project.name;
                projectSelect.appendChild(option);
            });

            // ملء لوحة تحكم المدير بجميع المشاريع
            if (projects.length === 0) {
                adminProjectsContainer.innerHTML = '<p>لم يتم العثور على مشاريع.</p>';
            } else {
                projects.forEach(project => {
                    adminProjectsContainer.appendChild(createProjectCard(project));
                });
            }

        } catch (error) {
            console.error(error);
            alert(error.message);
        }
    }

    /**
     * إنشاء بطاقة عرض لمشروع في لوحة تحكم المدير
     * @param {object} project - بيانات المشروع
     */
    function createProjectCard(project) {
        const card = document.createElement('div');
        card.className = 'project-card';
        card.innerHTML = `
            <h4>${project.name}</h4>
            <p>${project.description || 'لا يوجد وصف'}</p>
            <p>الحالة: <span class="status ${project.status}">${project.status}</span></p>
        `;

        // إضافة نموذج الرفع والتدريب إذا لم يكن المشروع جاهزًا
        if (project.status !== 'ready') {
            const trainButton = document.createElement('button');
            trainButton.textContent = 'بدء التدريب';
            trainButton.onclick = () => trainProject(project.id);
            if (project.status === 'training') trainButton.disabled = true;

            const uploadForm = document.createElement('div');
            uploadForm.className = 'upload-form';
            uploadForm.innerHTML = `
                <h5>رفع عينة صوتية جديدة</h5>
                <div class="form-group">
                    <input type="file" class="audio-file-input" accept="audio/wav">
                </div>
                <div class="form-group">
                    <input type="text" class="transcript-input" placeholder="النص المطابق للعينة الصوتية">
                </div>
                <button class="upload-sample-btn">رفع العينة</button>
            `;

            uploadForm.querySelector('.upload-sample-btn').onclick = (e) => {
                const fileInput = uploadForm.querySelector('.audio-file-input');
                const transcriptInput = uploadForm.querySelector('.transcript-input');
                uploadSample(project.id, fileInput.files[0], transcriptInput.value);
            };

            card.appendChild(uploadForm);
            card.appendChild(trainButton);
        }

        return card;
    }

    // --- وظائف التفاعل مع الواجهة الخلفية ---

    /**
     * إنشاء مشروع جديد
     */
    async function createProject() {
        const name = projectNameInput.value.trim();
        const description = projectDescriptionInput.value.trim();

        if (!name) {
            alert('اسم المشروع مطلوب.');
            return;
        }

        try {
            const response = await fetch('/api/projects', {
                method: 'POST',
                headers: ADMIN_HEADERS,
                body: JSON.stringify({ name, description }),
            });

            if (!response.ok) throw new Error('فشل إنشاء المشروع.');

            projectNameInput.value = '';
            projectDescriptionInput.value = '';
            fetchAndRenderProjects(); // تحديث القائمة
        } catch (error) {
            console.error(error);
            alert(error.message);
        }
    }

    /**
     * رفع عينة صوتية لمشروع
     * @param {number} projectId - معرف المشروع
     * @param {File} file - الملف الصوتي
     * @param {string} transcript - النص المطابق
     */
    async function uploadSample(projectId, file, transcript) {
        if (!file || !transcript.trim()) {
            alert('الرجاء اختيار ملف صوتي وإدخال النص المطابق.');
            return;
        }

        const formData = new FormData();
        formData.append('audio', file);
        formData.append('transcript', transcript);

        try {
            const response = await fetch(`/api/projects/${projectId}/samples`, {
                method: 'POST',
                headers: { 'X-User-Role': 'admin' }, // FormData لا تحتاج Content-Type
                body: formData,
            });

            if (!response.ok) throw new Error('فشل رفع العينة.');

            alert('تم رفع العينة بنجاح!');
            fetchAndRenderProjects();
        } catch (error) {
            console.error(error);
            alert(error.message);
        }
    }

    /**
     * بدء عملية تدريب (وهمية) لمشروع
     * @param {number} projectId - معرف المشروع
     */
    async function trainProject(projectId) {
        if (!confirm('هل أنت متأكد من أنك تريد بدء عملية التدريب؟ هذه العملية لا يمكن التراجع عنها.')) {
            return;
        }

        try {
            const response = await fetch(`/api/projects/${projectId}/train`, {
                method: 'POST',
                headers: ADMIN_HEADERS,
            });

            if (!response.ok) throw new Error('فشل بدء عملية التدريب.');

            alert('بدأت عملية التدريب (محاكاة). سيتم تحديث حالة المشروع.');
            fetchAndRenderProjects();
        } catch (error) {
            console.error(error);
            alert(error.message);
        }
    }

    /**
     * توليد الكلام من نص
     */
    async function generateSpeech() {
        const projectId = projectSelect.value;
        const text = textInput.value.trim();

        if (!projectId || !text) {
            alert('الرجاء اختيار شخصية وإدخال نص.');
            return;
        }

        generateSpeechBtn.disabled = true;
        generateSpeechBtn.textContent = 'جاري الإنشاء...';

        try {
            const response = await fetch('/api/generate-speech', {
                method: 'POST',
                headers: USER_HEADERS,
                body: JSON.stringify({ project_id: projectId, text: text }),
            });

            const result = await response.json();
            if (!response.ok) throw new Error(result.error || 'فشل إنشاء الصوت.');

            generatedAudioPlayer.src = result.audio_url;
            generatedAudioContainer.style.display = 'block';

        } catch (error) {
            console.error(error);
            alert(error.message);
        } finally {
            generateSpeechBtn.disabled = false;
            generateSpeechBtn.textContent = 'إنشاء الصوت';
        }
    }


    // --- ربط الأحداث ---
    createProjectBtn.addEventListener('click', createProject);
    generateSpeechBtn.addEventListener('click', generateSpeech);

    // --- التحميل الأولي ---
    fetchAndRenderProjects();
});