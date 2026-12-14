import type { RoadmapModule, RoadmapPhase } from '../src/types/naksh.ts';

export interface SkillNodeRule {
  id: string;
  title: string;
  phase: 'Foundations' | 'Intermediate' | 'Advanced' | 'Capstone & Deployment';
  dependencyType: 'mandatory' | 'recommended' | 'optional' | 'parallel';
  prerequisites: string[];
  subskills: string[];
  excludedIrrelevantPrerequisites?: string[];
  estimatedHours: number;
}

export interface SkillTrackBlueprint {
  key: string;
  aliases: string[];
  canonicalName: string;
  excludedSkills: string[];
  nodes: SkillNodeRule[];
}

export const SKILL_DEPENDENCY_DB: SkillTrackBlueprint[] = [
  {
    key: 'mern',
    aliases: ['mern', 'mern stack', 'mongodb express react node', 'full stack javascript'],
    canonicalName: 'MERN Stack Development',
    excludedSkills: ['java', 'advanced java', 'spring boot', 'c++', 'c#', '.net', 'php'],
    nodes: [
      {
        id: 'mern-js-foundations',
        title: 'JavaScript Foundations & ES6+',
        phase: 'Foundations',
        dependencyType: 'mandatory',
        prerequisites: [],
        subskills: ['Variables & Scope', 'Closures & Promises', 'Async/Await', 'Array Methods'],
        estimatedHours: 18,
      },
      {
        id: 'mern-html-css',
        title: 'Semantic HTML5 & Modern CSS',
        phase: 'Foundations',
        dependencyType: 'parallel',
        prerequisites: [],
        subskills: ['Flexbox & Grid', 'Responsive Layouts', 'Accessibility', 'Tailwind Basics'],
        estimatedHours: 14,
      },
      {
        id: 'mern-git-cli',
        title: 'Git Version Control & Terminal Workflow',
        phase: 'Foundations',
        dependencyType: 'recommended',
        prerequisites: [],
        subskills: ['Branching & Merging', 'GitHub Pull Requests', 'npm & Package Scripts'],
        estimatedHours: 6,
      },
      {
        id: 'mern-react',
        title: 'React.js Component Architecture',
        phase: 'Intermediate',
        dependencyType: 'mandatory',
        prerequisites: ['JavaScript Foundations & ES6+', 'Semantic HTML5 & Modern CSS'],
        subskills: ['JSX & Props', 'Hooks (useState, useEffect)', 'Routing', 'State Management'],
        estimatedHours: 24,
      },
      {
        id: 'mern-node',
        title: 'Node.js Runtime & Event Loop',
        phase: 'Intermediate',
        dependencyType: 'mandatory',
        prerequisites: ['JavaScript Foundations & ES6+'],
        subskills: ['Modules & File System', 'Event Loop', 'Environment Variables', 'HTTP Servers'],
        estimatedHours: 14,
      },
      {
        id: 'mern-express',
        title: 'Express.js REST APIs & Middleware',
        phase: 'Intermediate',
        dependencyType: 'mandatory',
        prerequisites: ['Node.js Runtime & Event Loop'],
        subskills: ['Routing & Controllers', 'Middleware', 'JWT Auth', 'Input Validation'],
        estimatedHours: 16,
      },
      {
        id: 'mern-mongodb',
        title: 'MongoDB & Mongoose Data Modeling',
        phase: 'Advanced',
        dependencyType: 'mandatory',
        prerequisites: ['Express.js REST APIs & Middleware'],
        subskills: ['Document Schemas', 'Indexes & Aggregations', 'CRUD Queries', 'Atlas Cloud'],
        estimatedHours: 14,
      },
      {
        id: 'mern-integration-deploy',
        title: 'Full-Stack Integration, Testing & Deployment',
        phase: 'Capstone & Deployment',
        dependencyType: 'mandatory',
        prerequisites: ['React.js Component Architecture', 'MongoDB & Mongoose Data Modeling'],
        subskills: ['CORS & API Security', 'End-to-End Integration', 'CI/CD & Cloud Hosting'],
        estimatedHours: 18,
      },
    ],
  },
  {
    key: 'ai-ml',
    aliases: ['ai', 'machine learning', 'artificial intelligence', 'deep learning', 'ml', 'ai/ml'],
    canonicalName: 'AI & Machine Learning Engineering',
    excludedSkills: ['java', 'php', 'cobol'],
    nodes: [
      {
        id: 'aiml-python',
        title: 'Python Programming & Scientific Tooling',
        phase: 'Foundations',
        dependencyType: 'mandatory',
        prerequisites: [],
        subskills: ['Data Structures', 'Functions & OOP', 'Virtual Environments', 'Jupyter'],
        estimatedHours: 16,
      },
      {
        id: 'aiml-math',
        title: 'Applied Linear Algebra, Calculus & Probability',
        phase: 'Foundations',
        dependencyType: 'mandatory',
        prerequisites: [],
        subskills: ['Vectors & Matrices', 'Gradients & Chain Rule', 'Distributions & Bayes'],
        estimatedHours: 20,
      },
      {
        id: 'aiml-data-libs',
        title: 'NumPy, Pandas & Exploratory Data Analysis',
        phase: 'Intermediate',
        dependencyType: 'mandatory',
        prerequisites: ['Python Programming & Scientific Tooling'],
        subskills: ['Vectorized Arrays', 'DataFrames & Cleaning', 'Feature Engineering'],
        estimatedHours: 14,
      },
      {
        id: 'aiml-classical-ml',
        title: 'Supervised & Unsupervised ML (Scikit-Learn)',
        phase: 'Intermediate',
        dependencyType: 'mandatory',
        prerequisites: ['NumPy, Pandas & Exploratory Data Analysis', 'Applied Linear Algebra, Calculus & Probability'],
        subskills: ['Regression & Classification', 'Tree Ensembles', 'Cross-Validation', 'Clustering'],
        estimatedHours: 22,
      },
      {
        id: 'aiml-deep-learning',
        title: 'Neural Networks & Deep Learning (PyTorch)',
        phase: 'Advanced',
        dependencyType: 'mandatory',
        prerequisites: ['Supervised & Unsupervised ML (Scikit-Learn)'],
        subskills: ['Backpropagation', 'CNNs & Transformers', 'Regularization', 'GPU Training'],
        estimatedHours: 26,
      },
      {
        id: 'aiml-genai-mlops',
        title: 'LLM Applications, Evaluation & Model Deployment',
        phase: 'Capstone & Deployment',
        dependencyType: 'recommended',
        prerequisites: ['Neural Networks & Deep Learning (PyTorch)'],
        subskills: ['Embeddings & RAG', 'Model Serving APIs', 'Drift & Latency Monitoring'],
        estimatedHours: 18,
      },
    ],
  },
  {
    key: 'robotics',
    aliases: ['robotics', 'embedded systems', 'automation', 'mechatronics', 'ros', 'ros2'],
    canonicalName: 'Robotics, Automation & Embedded Intelligence',
    excludedSkills: ['css animations', 'wordpress'],
    nodes: [
      {
        id: 'rob-prog',
        title: 'Python & C/C++ Systems Foundations',
        phase: 'Foundations',
        dependencyType: 'mandatory',
        prerequisites: [],
        subskills: ['Pointers & Memory', 'Python Scripting', 'Real-Time Loops'],
        estimatedHours: 18,
      },
      {
        id: 'rob-electronics',
        title: 'Microcontrollers, Sensors & Motor Actuation',
        phase: 'Foundations',
        dependencyType: 'parallel',
        prerequisites: [],
        subskills: ['GPIO/PWM/I2C/SPI', 'IMU & LiDAR Interfacing', 'PID Control Basics'],
        estimatedHours: 16,
      },
      {
        id: 'rob-kinematics',
        title: 'Kinematics, Dynamics & Physics Simulation',
        phase: 'Intermediate',
        dependencyType: 'mandatory',
        prerequisites: ['Python & C/C++ Systems Foundations'],
        subskills: ['Coordinate Frames', 'Forward/Inverse Kinematics', 'Gazebo / MuJoCo Sim'],
        estimatedHours: 20,
      },
      {
        id: 'rob-ros2',
        title: 'ROS 2 Middleware & Autonomous Navigation',
        phase: 'Advanced',
        dependencyType: 'mandatory',
        prerequisites: ['Kinematics, Dynamics & Physics Simulation', 'Microcontrollers, Sensors & Motor Actuation'],
        subskills: ['Nodes, Topics & Services', 'SLAM Mapping', 'Nav2 Path Planning'],
        estimatedHours: 24,
      },
      {
        id: 'rob-deploy',
        title: 'Perception AI & Hardware-in-the-Loop Capstone',
        phase: 'Capstone & Deployment',
        dependencyType: 'recommended',
        prerequisites: ['ROS 2 Middleware & Autonomous Navigation'],
        subskills: ['OpenCV Object Tracking', 'Edge Inference', 'Safety Watchdogs'],
        estimatedHours: 20,
      },
    ],
  },
  {
    key: 'data-science',
    aliases: ['data science', 'data analytics', 'business intelligence', 'data analyst'],
    canonicalName: 'Data Science & Decision Analytics',
    excludedSkills: ['java', 'assembly'],
    nodes: [
      {
        id: 'ds-sql',
        title: 'SQL & Relational Data Querying',
        phase: 'Foundations',
        dependencyType: 'mandatory',
        prerequisites: [],
        subskills: ['Joins & Aggregations', 'Window Functions', 'CTEs'],
        estimatedHours: 14,
      },
      {
        id: 'ds-python',
        title: 'Python & Pandas Data Wrangling',
        phase: 'Foundations',
        dependencyType: 'parallel',
        prerequisites: [],
        subskills: ['Data Cleaning', 'Merging & Reshaping', 'Time Series'],
        estimatedHours: 16,
      },
      {
        id: 'ds-stats',
        title: 'Inferential Statistics & Experimentation',
        phase: 'Intermediate',
        dependencyType: 'mandatory',
        prerequisites: ['Python & Pandas Data Wrangling'],
        subskills: ['Hypothesis Testing', 'Confidence Intervals', 'A/B Testing'],
        estimatedHours: 16,
      },
      {
        id: 'ds-viz',
        title: 'Data Visualization & Executive Storytelling',
        phase: 'Intermediate',
        dependencyType: 'recommended',
        prerequisites: ['SQL & Relational Data Querying'],
        subskills: ['Chart Selection', 'Interactive Dashboards', 'KPI Design'],
        estimatedHours: 12,
      },
      {
        id: 'ds-modeling',
        title: 'Predictive Modeling & End-to-End Analytics Capstone',
        phase: 'Capstone & Deployment',
        dependencyType: 'mandatory',
        prerequisites: ['Inferential Statistics & Experimentation', 'Data Visualization & Executive Storytelling'],
        subskills: ['Forecasting', 'Feature Importance', 'Decision Briefs'],
        estimatedHours: 18,
      },
    ],
  },
  {
    key: 'cloud-devops',
    aliases: ['cloud', 'devops', 'aws', 'azure', 'gcp', 'kubernetes', 'sre'],
    canonicalName: 'Cloud Architecture & DevOps Engineering',
    excludedSkills: ['photoshop'],
    nodes: [
      {
        id: 'cloud-linux',
        title: 'Linux Administration & Networking Fundamentals',
        phase: 'Foundations',
        dependencyType: 'mandatory',
        prerequisites: [],
        subskills: ['Shell & Permissions', 'TCP/IP & DNS', 'HTTP/TLS', 'SSH'],
        estimatedHours: 16,
      },
      {
        id: 'cloud-docker',
        title: 'Containerization with Docker',
        phase: 'Intermediate',
        dependencyType: 'mandatory',
        prerequisites: ['Linux Administration & Networking Fundamentals'],
        subskills: ['Dockerfiles', 'Multi-Stage Builds', 'Docker Compose'],
        estimatedHours: 14,
      },
      {
        id: 'cloud-cicd',
        title: 'CI/CD Automation & Cloud Core Services',
        phase: 'Intermediate',
        dependencyType: 'mandatory',
        prerequisites: ['Containerization with Docker'],
        subskills: ['GitHub Actions', 'IAM & VPC', 'Compute & Object Storage'],
        estimatedHours: 18,
      },
      {
        id: 'cloud-iac-k8s',
        title: 'Terraform IaC & Kubernetes Orchestration',
        phase: 'Advanced',
        dependencyType: 'mandatory',
        prerequisites: ['CI/CD Automation & Cloud Core Services'],
        subskills: ['Declarative Infra', 'Pods, Services & Ingress', 'Autoscaling'],
        estimatedHours: 24,
      },
      {
        id: 'cloud-obs',
        title: 'Observability, Security & Production Capstone',
        phase: 'Capstone & Deployment',
        dependencyType: 'recommended',
        prerequisites: ['Terraform IaC & Kubernetes Orchestration'],
        subskills: ['Logs & Metrics', 'Zero-Downtime Rollouts', 'Cost Optimization'],
        estimatedHours: 14,
      },
    ],
  },
];

export function matchSkillTrack(targetSkill: string): SkillTrackBlueprint | null {
  const normalized = targetSkill.toLowerCase().trim();
  for (const track of SKILL_DEPENDENCY_DB) {
    if (
      track.aliases.some((alias) => normalized.includes(alias) || alias.includes(normalized)) ||
      normalized.includes(track.key)
    ) {
      return track;
    }
  }
  return null;
}

/**
 * Validates AI-generated roadmap against our structured skill dependency database:
 * - Strips invalid/hallucinated prerequisites (e.g., Java in MERN Stack)
 * - Ensures Foundations -> Intermediate -> Advanced -> Capstone ordering
 * - Marks existing skills as skipped if matched
 */
export function validateAndNormalizeRoadmap(
  targetSkill: string,
  aiPhases: RoadmapPhase[],
  existingSkills: string[],
): RoadmapPhase[] {
  const matchedTrack = matchSkillTrack(targetSkill);
  const excludedSet = new Set(
    (matchedTrack?.excludedSkills ?? []).map((s) => s.toLowerCase()),
  );
  const normalizedExisting = existingSkills.map((s) => s.toLowerCase().trim());

  const phaseOrder: Record<RoadmapPhase['name'], number> = {
    Foundations: 1,
    Intermediate: 2,
    Advanced: 3,
    'Capstone & Deployment': 4,
  };

  const matchesExcluded = (text: string): boolean => {
    const lower = text.toLowerCase();
    for (const ex of excludedSet) {
      const escaped = ex.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const re = new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`);
      if (re.test(lower)) return true;
    }
    return false;
  };

  const cleanedPhases: RoadmapPhase[] = (aiPhases ?? [])
    .filter((phase) => phase && Array.isArray(phase.modules) && phase.modules.length > 0)
    .map((phase, pIdx) => {
      const safeName: RoadmapPhase['name'] =
        phase.name === 'Foundations' ||
        phase.name === 'Intermediate' ||
        phase.name === 'Advanced' ||
        phase.name === 'Capstone & Deployment'
          ? phase.name
          : pIdx === 0
            ? 'Foundations'
            : pIdx === 1
              ? 'Intermediate'
              : pIdx === 2
                ? 'Advanced'
                : 'Capstone & Deployment';

      const filteredModules: RoadmapModule[] = phase.modules
        .filter((mod) => {
          if (!mod.title || mod.title.trim().length === 0) return false;
          return !matchesExcluded(mod.title);
        })
        .map((mod, mIdx) => {
          const sanitizedPrereqs = (mod.prerequisites ?? []).filter((p) => !matchesExcluded(p));

          const titleLower = mod.title.toLowerCase();
          const alreadyKnown = normalizedExisting.some(
            (sk) => sk.length >= 2 && (titleLower.includes(sk) || sk.includes(titleLower)),
          );

          const depType =
            mod.dependencyType === 'mandatory' ||
            mod.dependencyType === 'recommended' ||
            mod.dependencyType === 'optional' ||
            mod.dependencyType === 'parallel'
              ? mod.dependencyType
              : 'mandatory';

          return {
            id: mod.id || `mod-${pIdx + 1}-${mIdx + 1}`,
            title: mod.title.slice(0, 120),
            description: (mod.description || '').slice(0, 350),
            dependencyType: depType,
            prerequisites: sanitizedPrereqs.slice(0, 6),
            subskills: (mod.subskills ?? []).slice(0, 6),
            exercises: (mod.exercises ?? []).slice(0, 4),
            projectIdea: (mod.projectIdea || 'Build a practical mini-project applying this module').slice(0, 220),
            assessmentTopic: (mod.assessmentTopic || mod.title).slice(0, 120),
            estimatedHours: Math.max(2, Math.min(80, Math.round(Number(mod.estimatedHours) || 10))),
            status: alreadyKnown
              ? 'skipped'
              : pIdx === 0 || depType === 'parallel' || sanitizedPrereqs.length === 0
                ? 'available'
                : 'locked',
            xpReward: Math.max(50, Math.min(500, Math.round(Number(mod.xpReward) || 120))),
          };
        });

      return {
        id: phase.id || `phase-${pIdx + 1}`,
        name: safeName,
        order: phaseOrder[safeName] ?? pIdx + 1,
        modules: filteredModules,
      };
    })
    .filter((p) => p.modules.length > 0)
    .sort((a, b) => a.order - b.order);

  // If AI returned empty or overly stripped modules, fall back to our verified skill graph
  if (cleanedPhases.length === 0 && matchedTrack) {
    const grouped = new Map<RoadmapPhase['name'], RoadmapModule[]>();
    for (const node of matchedTrack.nodes) {
      const list = grouped.get(node.phase) ?? [];
      const titleLower = node.title.toLowerCase();
      const known = normalizedExisting.some((sk) => sk.length >= 2 && titleLower.includes(sk));
      list.push({
        id: node.id,
        title: node.title,
        description: `Core competency covering ${node.subskills.join(', ')}.`,
        dependencyType: node.dependencyType,
        prerequisites: node.prerequisites,
        subskills: node.subskills,
        exercises: [`Complete guided lab on ${node.subskills[0] ?? node.title}`],
        projectIdea: `Build an applied deliverable demonstrating ${node.title}`,
        assessmentTopic: node.title,
        estimatedHours: node.estimatedHours,
        status: known ? 'skipped' : node.prerequisites.length === 0 ? 'available' : 'locked',
        xpReward: node.estimatedHours * 10,
      });
      grouped.set(node.phase, list);
    }

    return Array.from(grouped.entries()).map(([name, modules], idx) => ({
      id: `phase-${idx + 1}`,
      name,
      order: phaseOrder[name],
      modules,
    }));
  }

  return cleanedPhases;
}
