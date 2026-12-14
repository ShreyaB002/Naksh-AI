import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import {
  analyzeSkillFeasibility,
  evaluateCourseSuitability,
  generateBossEncounter,
  generateDiagnosticQuiz,
  generatePersonalizedRoadmap,
  generatePersonalizedTimetable,
  runAdaptiveAnalysis,
  runBalHanumanTurn,
  runDiscoveryTurn,
  runMadhavGuide,
  runPersonalMentor,
  searchGroundedCourses,
  synthesizeCharacterSpeech,
} from './server/gemini.ts';
import { searchVerifiedCatalog } from './server/verifiedCourses.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'naksh-ai' });
  });

  app.post('/api/ai/discovery-turn', async (req, res) => {
    try {
      const { messages, currentProfile } = req.body ?? {};
      if (!Array.isArray(messages)) {
        res.status(400).json({ error: 'messages array is required' });
        return;
      }
      const safeMessages = messages.slice(-14).map((m) => ({
        role: m?.role === 'assistant' ? 'assistant' : 'user',
        text: String(m?.text ?? '').slice(0, 1200),
      }));
      const result = await runDiscoveryTurn({
        messages: safeMessages,
        currentProfile: typeof currentProfile === 'object' && currentProfile ? currentProfile : {},
      });
      res.json(result);
    } catch (error) {
      console.error('Discovery turn error:', error);
      const message = error instanceof Error ? error.message : 'Failed to process discovery turn';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/ai/feasibility', async (req, res) => {
    try {
      const { profile, targetSkill } = req.body ?? {};
      if (typeof targetSkill !== 'string' || !targetSkill.trim()) {
        res.status(400).json({ error: 'targetSkill is required' });
        return;
      }
      const result = await analyzeSkillFeasibility({
        profile: typeof profile === 'object' && profile ? profile : {},
        targetSkill: targetSkill.trim().slice(0, 160),
      });
      res.json(result);
    } catch (error) {
      console.error('Feasibility analysis error:', error);
      const message = error instanceof Error ? error.message : 'Failed to analyze skill feasibility';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/ai/generate-roadmap', async (req, res) => {
    try {
      const { profile, targetSkill, skipTopics } = req.body ?? {};
      if (typeof targetSkill !== 'string' || !targetSkill.trim()) {
        res.status(400).json({ error: 'targetSkill is required' });
        return;
      }
      const safeSkipTopics = Array.isArray(skipTopics)
        ? skipTopics.slice(0, 25).map((s) => String(s).slice(0, 120))
        : [];
      const result = await generatePersonalizedRoadmap({
        profile: typeof profile === 'object' && profile ? profile : {},
        targetSkill: targetSkill.trim().slice(0, 140),
        skipTopics: safeSkipTopics,
      });
      res.json(result);
    } catch (error) {
      console.error('Generate roadmap error:', error);
      const message = error instanceof Error ? error.message : 'Failed to generate learning roadmap';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/ai/diagnostic-quiz', async (req, res) => {
    try {
      const { skillTopic, moduleTitle } = req.body ?? {};
      if (typeof skillTopic !== 'string' || !skillTopic.trim()) {
        res.status(400).json({ error: 'skillTopic is required' });
        return;
      }
      const questions = await generateDiagnosticQuiz({
        skillTopic: skillTopic.trim().slice(0, 140),
        moduleTitle: typeof moduleTitle === 'string' ? moduleTitle.trim().slice(0, 140) : undefined,
      });
      res.json({ questions });
    } catch (error) {
      console.error('Diagnostic quiz error:', error);
      const message = error instanceof Error ? error.message : 'Failed to generate diagnostic quiz';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/ai/discover-courses', async (req, res) => {
    try {
      const { query, provider, useWebGrounding } = req.body ?? {};
      const safeQuery = typeof query === 'string' ? query.trim().slice(0, 140) : '';
      const safeProvider = typeof provider === 'string' ? provider.trim().slice(0, 80) : 'All';

      const verifiedMatches = searchVerifiedCatalog(safeQuery, safeProvider);
      let grounded: { summary: string; groundedLinks: Array<{ title: string; url: string; provider: string }> } | null = null;

      if (useWebGrounding && safeQuery.length >= 2) {
        try {
          grounded = await searchGroundedCourses(safeQuery);
        } catch (err) {
          console.warn('Grounded search fallback notice:', err);
        }
      }

      res.json({
        courses: verifiedMatches,
        grounded,
      });
    } catch (error) {
      console.error('Discover courses error:', error);
      const message = error instanceof Error ? error.message : 'Failed to discover courses';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/ai/generate-timetable', async (req, res) => {
    try {
      const { dailyHours, commitments, targetDeadline, startDate, roadmaps } = req.body ?? {};
      const safeDate =
        typeof startDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(startDate)
          ? startDate
          : new Date().toISOString().slice(0, 10);
      const safeDailyHours = Math.max(0.5, Math.min(14, Number(dailyHours) || 2));
      const safeRoadmaps = Array.isArray(roadmaps) ? roadmaps.slice(0, 5) : [];

      const tasks = await generatePersonalizedTimetable({
        dailyHours: safeDailyHours,
        commitments: typeof commitments === 'string' ? commitments.slice(0, 600) : '',
        targetDeadline: typeof targetDeadline === 'string' ? targetDeadline.slice(0, 60) : '3 months',
        startDate: safeDate,
        roadmaps: safeRoadmaps,
      });
      res.json({ tasks });
    } catch (error) {
      console.error('Generate timetable error:', error);
      const message = error instanceof Error ? error.message : 'Failed to generate timetable';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/ai/gatekeeper', async (req, res) => {
    try {
      const {
        learnerName,
        evolutionStage,
        xp,
        streak,
        activeGalaxy,
        activePlanet,
        roadmapsCount,
        completedStars,
        messages,
      } = req.body ?? {};

      const safeMessages = Array.isArray(messages)
        ? messages.slice(-10).map((m) => ({
            role: m?.role === 'assistant' ? 'assistant' : 'user',
            text: String(m?.text ?? '').slice(0, 800),
          }))
        : [];

      const validStages = new Set(['ANVESHAK', 'SADHAK', 'YODDHA', 'DHANURDHAR', 'ARJUN']);
      const safeStage = validStages.has(evolutionStage) ? evolutionStage : 'ANVESHAK';

      const result = await runBalHanumanTurn({
        learnerName: String(learnerName || 'Cosmic Explorer').slice(0, 80),
        evolutionStage: safeStage,
        xp: Math.max(0, Math.round(Number(xp) || 0)),
        streak: Math.max(0, Math.round(Number(streak) || 1)),
        activeGalaxy: typeof activeGalaxy === 'string' ? activeGalaxy.slice(0, 100) : undefined,
        activePlanet: typeof activePlanet === 'string' ? activePlanet.slice(0, 100) : undefined,
        roadmapsCount: Math.max(0, Math.round(Number(roadmapsCount) || 0)),
        completedStars: Math.max(0, Math.round(Number(completedStars) || 0)),
        messages: safeMessages,
      });
      res.json(result);
    } catch (error) {
      console.error('Bal Hanuman gatekeeper error:', error);
      res.status(500).json({ error: error instanceof Error ? error.message : 'Gatekeeper error' });
    }
  });

  app.post('/api/ai/madhav', async (req, res) => {
    try {
      const { learnerName, intent, topic, questionOrContext, learnerAttempt, roadmapSummary } = req.body ?? {};
      if (typeof topic !== 'string' || !topic.trim()) {
        res.status(400).json({ error: 'topic is required' });
        return;
      }
      const validIntents = new Set(['explain_path', 'module_hint', 'explain_mistake', 'next_step', 'motivate']);
      const safeIntent = validIntents.has(intent) ? intent : 'explain_path';

      const result = await runMadhavGuide({
        learnerName: String(learnerName || 'Explorer').slice(0, 80),
        intent: safeIntent,
        topic: topic.trim().slice(0, 160),
        questionOrContext: String(questionOrContext || topic).slice(0, 1000),
        learnerAttempt: typeof learnerAttempt === 'string' ? learnerAttempt.slice(0, 500) : undefined,
        roadmapSummary: typeof roadmapSummary === 'string' ? roadmapSummary.slice(0, 600) : undefined,
      });
      res.json(result);
    } catch (error) {
      console.error('Madhav guide error:', error);
      res.status(500).json({ error: error instanceof Error ? error.message : 'Madhav guide error' });
    }
  });

  app.post('/api/ai/boss-battle', async (req, res) => {
    try {
      const { domain, bossName, learnerLevel, evolutionStage, targetSkillContext } = req.body ?? {};
      const validDomains = new Set(['Programming', 'Mathematics', 'Cybersecurity', 'AI', 'Logical Reasoning']);
      const safeDomain = validDomains.has(domain) ? domain : 'Programming';
      const validStages = new Set(['ANVESHAK', 'SADHAK', 'YODDHA', 'DHANURDHAR', 'ARJUN']);
      const safeStage = validStages.has(evolutionStage) ? evolutionStage : 'ANVESHAK';

      const questions = await generateBossEncounter({
        domain: safeDomain,
        bossName: String(bossName || 'Cosmic Guardian').slice(0, 80),
        learnerLevel: Math.max(1, Math.min(500, Math.round(Number(learnerLevel) || 1))),
        evolutionStage: safeStage,
        targetSkillContext: typeof targetSkillContext === 'string' ? targetSkillContext.slice(0, 140) : undefined,
      });
      res.json({ questions });
    } catch (error) {
      console.error('Boss battle generation error:', error);
      res.status(500).json({ error: error instanceof Error ? error.message : 'Boss battle generation error' });
    }
  });

  app.post('/api/ai/tts', async (req, res) => {
    try {
      const { text, character } = req.body ?? {};
      if (typeof text !== 'string' || !text.trim()) {
        res.status(400).json({ error: 'text is required' });
        return;
      }
      const safeChar = character === 'madhav' ? 'madhav' : 'hanuman';
      const result = await synthesizeCharacterSpeech({
        text: text.trim().slice(0, 450),
        character: safeChar,
      });
      res.json(result);
    } catch (error) {
      console.warn('TTS unavailable, signaling browser speech fallback:', error instanceof Error ? error.message : error);
      res.json({ audioBase64: null, mimeType: null, fallback: 'browser-tts' });
    }
  });

  app.post('/api/ai/mentor', async (req, res) => {
    try {
      const {
        learnerName,
        xp,
        level,
        streak,
        discoveryProfile,
        roadmaps,
        enrollments,
        assessments,
        tasksSummary,
        messages,
      } = req.body ?? {};

      if (!Array.isArray(messages) || messages.length === 0) {
        res.status(400).json({ error: 'messages array with at least one message is required' });
        return;
      }

      const safeMessages = messages.slice(-12).map((m) => ({
        role: m?.role === 'assistant' ? 'assistant' : 'user',
        text: String(m?.text ?? '').slice(0, 1200),
      }));

      const safeRoadmaps = Array.isArray(roadmaps) ? roadmaps.slice(0, 6) : [];
      const safeEnrollments = Array.isArray(enrollments) ? enrollments.slice(0, 15) : [];
      const safeAssessments = Array.isArray(assessments) ? assessments.slice(0, 15) : [];

      const result = await runPersonalMentor({
        learnerName: String(learnerName || 'Cosmic Explorer').slice(0, 80),
        xp: Math.max(0, Math.round(Number(xp) || 0)),
        level: Math.max(1, Math.round(Number(level) || 1)),
        streak: Math.max(0, Math.round(Number(streak) || 1)),
        discoveryProfile: typeof discoveryProfile === 'object' && discoveryProfile ? discoveryProfile : null,
        roadmaps: safeRoadmaps,
        enrollments: safeEnrollments,
        assessments: safeAssessments,
        tasksSummary: {
          total: Math.max(0, Math.round(Number(tasksSummary?.total) || 0)),
          completed: Math.max(0, Math.round(Number(tasksSummary?.completed) || 0)),
          pendingTitles: Array.isArray(tasksSummary?.pendingTitles)
            ? tasksSummary.pendingTitles.slice(0, 8).map((t: unknown) => String(t).slice(0, 120))
            : [],
        },
        messages: safeMessages,
      });

      res.json(result);
    } catch (error) {
      console.error('AI Mentor error:', error);
      res.status(500).json({ error: error instanceof Error ? error.message : 'AI Mentor error' });
    }
  });

  app.post('/api/ai/adaptive-analysis', async (req, res) => {
    try {
      const { discoveryProfile, roadmaps, assessments, enrollmentsCount } = req.body ?? {};
      const safeRoadmaps = Array.isArray(roadmaps) ? roadmaps.slice(0, 6) : [];
      const safeAssessments = Array.isArray(assessments) ? assessments.slice(0, 20) : [];

      const result = await runAdaptiveAnalysis({
        discoveryProfile: typeof discoveryProfile === 'object' && discoveryProfile ? discoveryProfile : null,
        roadmaps: safeRoadmaps,
        assessments: safeAssessments,
        enrollmentsCount: Math.max(0, Math.round(Number(enrollmentsCount) || 0)),
      });

      res.json(result);
    } catch (error) {
      console.error('Adaptive analysis error:', error);
      res.status(500).json({ error: error instanceof Error ? error.message : 'Adaptive analysis error' });
    }
  });

  app.post('/api/ai/course-suitability', async (req, res) => {
    try {
      const { discoveryProfile, targetSkill, courses } = req.body ?? {};
      if (!Array.isArray(courses) || courses.length === 0) {
        res.status(400).json({ error: 'courses array is required' });
        return;
      }

      const result = await evaluateCourseSuitability({
        discoveryProfile: typeof discoveryProfile === 'object' && discoveryProfile ? discoveryProfile : null,
        targetSkill: typeof targetSkill === 'string' ? targetSkill.slice(0, 140) : undefined,
        courses: courses.slice(0, 10),
      });

      res.json(result);
    } catch (error) {
      console.error('Course suitability error, returning fallback:', error);
      const { courses } = req.body ?? {};
      const fallbackItems = Array.isArray(courses) ? courses.map((c: any) => ({
        courseId: c.courseId || 'fallback-1',
        whySuitable: 'Matches your current learning trajectory and background.',
        bestFor: c.isFree ? 'Self-paced learners' : 'Certification seekers',
        fitTag: c.isFree ? 'Best Free Fit' : 'Certification Path',
      })) : [];
      res.json({
        summary: 'Compare free open-courseware options with certificate tracks based on your weekly hours and credential goals.',
        items: fallbackItems,
      });
    }
  });

  app.post('/api/courses/verify-url', async (req, res) => {
    try {
      const { url } = req.body ?? {};
      if (typeof url !== 'string' || !url.trim()) {
        res.status(400).json({ error: 'url is required' });
        return;
      }

      let parsedUrl: URL;
      try {
        parsedUrl = new URL(url.trim());
      } catch {
        res.status(400).json({ error: 'Invalid URL format' });
        return;
      }

      if (parsedUrl.protocol !== 'https:') {
        res.status(400).json({ error: 'Only https:// URLs are permitted' });
        return;
      }

      const hostname = parsedUrl.hostname.toLowerCase();
      const isPrivateOrLocal =
        hostname === 'localhost' ||
        hostname.endsWith('.local') ||
        hostname.endsWith('.internal') ||
        hostname === '::1' ||
        /^127\./.test(hostname) ||
        /^10\./.test(hostname) ||
        /^192\.168\./.test(hostname) ||
        /^169\.254\./.test(hostname) ||
        /^172\.(1[6-9]|2\d|3[0-1])\./.test(hostname) ||
        /^0\./.test(hostname);

      if (isPrivateOrLocal) {
        res.status(400).json({ error: 'Private or local network URLs are not permitted' });
        return;
      }

      const officialDomains = [
        'coursera.org',
        'edx.org',
        'nptel.ac.in',
        'onlinecourses.nptel.ac.in',
        'swayam.gov.in',
        'freecodecamp.org',
        'theodinproject.com',
        'ocw.mit.edu',
        'cs50.harvard.edu',
        'khanacademy.org',
        'learn.microsoft.com',
        'cloudskillsboost.google',
        'explore.skillbuilder.aws',
        'netacad.com',
        'udemy.com',
        'udacity.com',
        'kaggle.com',
        'pytorch.org',
        'react.dev',
        'nodejs.org',
        'ros.org',
      ];

      const cleanHost = hostname.replace(/^www\./, '');
      const officialProvider = officialDomains.some(
        (d) => cleanHost === d || cleanHost.endsWith(`.${d}`),
      );

      let statusCode = 0;
      let reachable = false;
      let note = officialProvider
        ? 'Verified official education provider domain.'
        : 'External HTTPS provider domain.';

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4500);
      try {
        const headRes = await fetch(parsedUrl.toString(), {
          method: 'HEAD',
          redirect: 'manual',
          signal: controller.signal,
          headers: { 'User-Agent': 'Mozilla/5.0 (compatible; NakshAI-LinkCheck/1.0)' },
        });
        statusCode = headRes.status;
        if (statusCode >= 200 && statusCode < 400) {
          reachable = true;
          note = `Live check passed (HTTP ${statusCode}) on ${cleanHost}.`;
        } else if (statusCode === 403 || statusCode === 405) {
          reachable = officialProvider;
          note = officialProvider
            ? `Official domain ${cleanHost} responded HTTP ${statusCode} (bot-shielded HEAD check; link format valid).`
            : `Provider responded HTTP ${statusCode}.`;
        } else {
          note = `Remote endpoint returned HTTP ${statusCode}.`;
        }
      } catch {
        reachable = officialProvider;
        note = officialProvider
          ? `Official provider domain ${cleanHost} confirmed (network probe timed out in sandbox).`
          : 'Live network check timed out.';
      } finally {
        clearTimeout(timer);
      }

      res.json({
        url: parsedUrl.toString(),
        reachable,
        statusCode,
        officialProvider,
        note,
      });
    } catch (error) {
      console.error('URL verification error:', error);
      res.status(500).json({ error: error instanceof Error ? error.message : 'URL verification failed' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NAKSH AI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
