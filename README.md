# CareerPilot

CareerPilot is a full-stack React and Express placement-preparation workspace for tracking applications, DSA practice, skills, profile details, resumes, and placement readiness.

## Local setup

1. Install MongoDB Community Server and ensure the MongoDB service is running on `127.0.0.1:27017`.
2. Install dependencies:

   ```powershell
   cd c:\Users\LENOVO\Desktop\CareerPilot\CareerPilot
   npm install
   cd server
   npm install
   ```

3. Configure `server/.env` for MongoDB and JWT:

   ```text
   PORT=5000
   MONGO_URI=mongodb://127.0.0.1:27017/careerpilot_local
   JWT_SECRET=<random-secret-of-at-least-32-bytes>
   CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
   ```

4. Configure `.env` for the frontend:

   ```text
   VITE_API_BASE_URL=http://localhost:5000
   ```

5. Start both services:

   ```powershell
   .\start.bat
   ```

   Open `http://localhost:5173`.

## Development checks

```powershell
npm test
npm run lint
npm run build
```

Run the backend checks separately:

```powershell
cd server
npm test
```

## Placement readiness score

`GET /api/readiness` returns a deterministic estimate based only on saved profile, skill, and DSA data. It is not an assessment of candidate ability, a hiring decision, or a guarantee of placement.

The score is out of 100:

- **Profile details: 40 points.** Eight points each for a saved name, both university and degree, graduation year, target role, and preferred location.
- **Skills: 30 points.** Six points for each distinct saved skill, up to five skills. Category and self-reported proficiency are stored for display but do not imply verified competence and do not change the score.
- **DSA practice: 30 points.** Three points for each saved problem marked solved, up to ten problems. To Do and Attempted entries do not count as solved.

The API returns each factor's rule, earned and maximum points, missing areas, and recommendations, as well as the record counts used. The frontend displays this same API response rather than reimplementing the calculation. No job-application activity, company probabilities, mock assessments, or inferred achievements affect the score.

## Resume builder and analysis

The authenticated `GET` and `PUT /api/resume` endpoints load and save resume contact details, education, skills, projects, experience, and certifications in MongoDB, scoped to the current user. The builder preview uses only that data. **Export PDF** opens the browser print dialog; select **Save as PDF**. No external PDF service is used.

Resume analysis accepts pasted resume text and a pasted job description at `POST /api/resume/analyze` (up to 30,000 characters each). It performs deterministic token/keyword overlap and section-label/clarity checks; it does not call an AI model, parse uploaded files, or generate an ATS score. Missing job-description terms are prompts to review, not qualifications to claim. Do not add fabricated experience, skills, metrics, or credentials. File upload is not supported, so no document formats or upload size limits are implied.

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and Oxlint's TypeScript related rules in your project.
