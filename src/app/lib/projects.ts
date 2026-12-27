import type { ProjectId } from './routes.js'
import kinetiqTerminal from '../../assets/kinetiq/terminal.png'
import kinetiqArchitecture from '../../assets/kinetiq/diagram.webp'
import kinetiqFindStream from '../../assets/kinetiq/find_stream.png'
import kinetiqPostGeneration from '../../assets/kinetiq/post_generation.png'
import pythonLogo from '../../assets/tech/python.svg'
import richLogo from '../../assets/tech/rich.svg'
import ytDlpLogo from '../../assets/tech/yt-dlp.svg'
import whisperLogo from '../../assets/tech/faster-whisper.svg'
import numpyLogo from '../../assets/tech/numpy.svg'
import ffmpegLogo from '../../assets/tech/ffmpeg.svg'
import ghostCover from '../../assets/work/ghost-cover.svg'
import androidStudioLogo from '../../assets/tech/androidstudio.svg'
import firebaseLogo from '../../assets/tech/firebase.svg'
import flaskLogo from '../../assets/tech/flask.svg'
import opencvLogo from '../../assets/tech/opencv.svg'
import cloudinaryLogo from '../../assets/tech/cloudinary.svg'
import kotlinLogo from '../../assets/tech/kotlin.svg'
import mediapipeLogo from '../../assets/tech/mediapipe.svg'
import gradleLogo from '../../assets/tech/gradle.svg'
import yoloLogo from '../../assets/tech/yolo.svg'
import botCoverLocked from '../../assets/work/bot-cover-locked.svg'
import gmCover from '../../assets/work/gm_cover.png'
import gmLeaderboard from '../../assets/work/leaderboard.png'
import gmPlayerCard from '../../assets/work/player_card.png'
import gmGamesCard from '../../assets/work/games_card.png'
import gmHallOfFame from '../../assets/work/hall_of_fame.png'
import gmAdminLogin from '../../assets/work/admin_login.png'
import gmAdminCreateGame from '../../assets/work/admin_create_game.png'
import gmAdminManageSeason from '../../assets/work/admin_manage_season.png'
import gmAdminActivityLogs from '../../assets/work/admin_activity_logs.png'
import reactLogo from '../../assets/tech/react.svg'
import typescriptLogo from '../../assets/tech/typescript.svg'
import viteLogo from '../../assets/tech/vite.svg'
import tailwindLogo from '../../assets/tech/tailwindcss.svg'
import shadcnLogo from '../../assets/tech/shadcnui.svg'
import supabaseLogo from '../../assets/tech/supabase.svg'
import tanstackLogo from '../../assets/tech/tanstack.svg'
import vercelLogo from '../../assets/tech/vercel.svg'
import reactRouterLogo from '../../assets/tech/reactrouter.svg'
import radixLogo from '../../assets/tech/radixui.svg'
import framerLogo from '../../assets/tech/framer.svg'
import threeLogo from '../../assets/tech/threedotjs.svg'
import reactHookFormLogo from '../../assets/tech/reacthookform.svg'
import vitestLogo from '../../assets/tech/vitest.svg'
import rechartsLogo from '../../assets/tech/recharts.svg'

export type Metric = { value: string; label: string }
export type Shot = { src: string; alt: string; width: number; height: number; caption?: string }
export type Quote = { text: string; source: string }
// Card copy: `role` is the label chip, `text` the heading, `highlight` is quoted verbatim from `text`, `more` the body line.
// `kicker` and `sub` stack above the heading on the featured card only.
export type Endorsement = { text: string; role: string; highlight?: string; more?: string; kicker?: string; sub?: string }
export type Flow = { label: string; steps: string[] }
// Rendered by the Remotion project in video/ into public/films.
// NDA films are AES-GCM encrypted; their key and iv only exist inside the unlocked case study.
export type Film = { src: string; poster: string; captions: string; duration: string; key?: string; iv?: string }

export type CaseStudy = {
  full?: boolean
  architecture?: Shot & { stages: { title: string; body: string }[] }
  installation?: {
    command: string
    requirements: string
    platforms: { name: string; commands: string }[]
    launch: string
    firstRun: string
    menu: { key: string; action: string; usage: string }[]
    commands: { command: string; usage: string }[]
    output: string
  }
  problem: { body: string; stats?: Metric[]; quote?: Quote }
  insight: string
  contrast?: { title: string; items: string[]; keep: boolean }[]
  decisions: { title: string; body: string; shots: Shot[]; flows?: Flow[]; compare?: true }[]
  result: { title?: string; body: string; metrics?: Metric[]; note?: string; quote?: Quote; changes?: [string, string][]; shots?: Shot[] }
  takeaway: { line: string; body?: string }
  partners?: Endorsement[]
  film?: Film
  // Replaces the public cover once a locked case study is opened.
  cover?: Shot
}

type Teaser = {
  id: ProjectId
  name: string
  category: string
  headline: string
  description: string
  summary: string
  role: string
  organization: string
  timeline?: string
  status?: string
  team: string
  scope: string
  metrics: Metric[]
  color: string
  ink: string
  cover: Shot
  // Link to the repository, shown on the project page for open-source work.
  source?: string
  // Live URL for shipped work; linked from the Work page and the project hero.
  site?: string
  stack?: { name: string; logo: string; logoTone?: 'light' | 'dark' | 'mono' }[]
  // Earlier work is listed on the Work page only, after the featured projects.
  earlier?: true
  // Self-initiated or challenge work that wasn't built: Work page only, labelled as a concept.
  concept?: true
}

// Locked case studies live encrypted in src/protected/<id> and open with a password.
export type Project = Teaser & ((CaseStudy & { locked?: never }) | { locked: true })

const kinetiqScreenshot: Shot = {
  src: kinetiqTerminal,
  alt: 'Kinetiq running in PowerShell with Codex selected and the Clip a video or stream option highlighted',
  width: 1282,
  height: 597,
}

export const projects: Project[] = [
  {
    id: 'kinetiq',
    name: 'Kinetiq',
    category: 'Open source · Video editing CLI',
    headline: 'Turn hours into highlights.',
    description: 'Give Kinetiq a stream link or a recording. It finds the best moments, keeps the action and facecam in frame, and exports vertical clips with word-by-word captions.',
    summary: 'A local-first video editor that turns a stream link or a recording into captioned vertical clips, straight from the terminal.',
    role: 'Creator & developer',
    organization: 'Personal project',
    timeline: 'December 2026',
    status: 'Open source · macOS, Windows and Linux',
    team: 'Solo',
    scope: 'Terminal interface, speech recognition, highlight ranking, audio sync and video rendering',
    source: 'https://github.com/itzAsmit/Kinetiq',
    color: '#98f2d4',
    ink: '#062520',
    cover: kinetiqScreenshot,
    metrics: [
      { value: '15–59s', label: 'Clip length' },
      { value: '9:16', label: 'Vertical video' },
      { value: '4', label: 'AI CLI options' },
    ],
    full: true,
    installation: {
      command: 'uv tool install git+https://github.com/itzAsmit/Kinetiq.git',
      requirements: 'Start with a recent version of Python and at least 3 GB of free space. On Linux, install Git, uv, FFmpeg and FFprobe using your distribution’s package manager or the tools’ own installers. For YouTube downloads, add Deno or Node.js. On macOS and Windows, use the commands below for any tools you need.',
      platforms: [
        { name: 'macOS · Homebrew', commands: 'brew install git uv ffmpeg deno' },
        { name: 'Windows · PowerShell', commands: 'winget install Git.Git\nwinget install astral-sh.uv\nwinget install Gyan.FFmpeg\nwinget install DenoLand.Deno' },
      ],
      launch: 'kinetiq',
      firstRun: 'On first launch, Kinetiq checks your tools, downloads the speech and face detection models, and lets you choose an AI assistant. For automatic ranking, sign in to Antigravity CLI, Claude Code, Codex or OpenCode. You can search for streams without one.',
      menu: [
        { key: '1', action: 'Clip a video or stream', usage: 'Paste a link or file path, choose how many clips you want and optionally describe what to look for.' },
        { key: '2', action: 'Find streams', usage: 'Enter a topic and the number of streams to list.' },
        { key: '3', action: 'Find and clip', usage: 'Search by topic, then automatically render highlights from the results.' },
        { key: '4', action: 'Change model', usage: 'Switch your AI tool and choose an available model.' },
        { key: '5', action: 'Check & repair', usage: 'Check models, dependencies and GPU support, then install missing tools.' },
        { key: 'Q', action: 'Quit', usage: 'Exit Kinetiq and return to your shell.' },
      ],
      commands: [
        { command: 'kinetiq clip "match.mp4" --clips 3', usage: 'Make up to three clips. Replace match.mp4 with your file path or video URL.' },
        { command: 'kinetiq find --topic "Valorant"', usage: 'List recent Valorant streams so you can choose a recording.' },
        { command: 'kinetiq clip --find --topic "Fortnite" --count 5', usage: 'Find up to five Fortnite streams and clip each one.' },
        { command: 'kinetiq clip "match.mp4" --focus "last-round comebacks" --repick', usage: 'Pick new moments from the same recording using the cached transcript.' },
        { command: 'kinetiq doctor', usage: 'Check the installation and report missing tools.' },
        { command: 'kinetiq setup', usage: 'Install dependencies and download the required models.' },
        { command: 'kinetiq update', usage: 'Check for a newer release and update Kinetiq.' },
        { command: 'kinetiq clip --help', usage: 'See all clipping options, including layout, language and time range.' },
      ],
      output: 'Open Kinetiq Outputs in your Downloads folder. Each recording has its own folder with the clips, previews, posting copy and edit metadata.',
    },
    problem: {
      body: 'A streamer wins a round and the chat explodes. The reaction lasts five seconds, but the line that makes it funny came twenty seconds earlier. Finding both moments in a long recording is the first job. Then an editor has to fit the gameplay and the facecam on a phone screen, time the captions and export the clip. I wanted to make that whole first pass from one terminal window.',
    },
    insight: 'The loudest second tells you where to look. The transcript tells you where to start the story.',
    architecture: {
      src: kinetiqArchitecture,
      width: 2482,
      height: 3706,
      alt: 'Kinetiq system architecture showing how the command line connects clip discovery and production to media downloads, AI providers and local setup.',
      stages: [
        {
          title: 'Clip discovery',
          body: 'Kinetiq listens to the stream first. It uses the transcript, spikes in volume and bursts of chat activity to find moments worth clipping.',
        },
        {
          title: 'Clip production',
          body: 'Once it has the timestamps, Kinetiq downloads just those video segments, syncs the audio and frames each clip for a vertical screen.',
        },
      ],
    },
    decisions: [
      {
        title: 'Start with whatever the creator has',
        body: 'Someone with a recording can drop in a file path. Someone following a live event can paste a link, search by topic or check a watchlist. I put those choices in an interactive menu alongside the model picker and a repair tool. The same actions work as commands, so a repeat run can skip the menu.',
        shots: [
          {
            ...kinetiqScreenshot,
            caption: 'The main menu after setup. The status line confirms the tools are ready, and the menu shows which AI will rank the clips.',
          },
          {
            src: kinetiqFindStream,
            alt: 'Kinetiq showing a three-hour, 21-minute YouTube stream by Windah Basudara in the GTA 6 search results',
            width: 1920,
            height: 1007,
            caption: 'A search for “GTA 6” returns one stream here. The title, runtime and view count help the creator decide whether to clip it.',
          },
        ],
      },
      {
        title: 'Listen before downloading the footage',
        body: 'For a stream link, Kinetiq checks the available formats and locks in the highest HD resolution before fetching audio. Whisper tiny transcribes it locally in ten-minute blocks. I cache each block so a two-hour recording takes twelve reusable passes. If the run stops during the last block, the first eleven are already on disk. Local recordings stay in place.',
        flows: [
          { label: 'How a stream becomes a clip', steps: ['Check quality', 'Cache audio', 'Transcribe', 'Rank moments', 'Render clips'] },
        ],
        shots: [],
      },
      {
        title: 'Give the model context and the editor control',
        body: 'I tag the transcript when the audio jumps by 7 dB or a YouTube chat replay moves at three times its usual pace. Kinetiq sends the annotated text and the creator’s brief to their chosen AI tool in ten-minute windows. Each window shares twenty seconds with the next, so a joke that starts just before the boundary can still land in the same passage.',
        shots: [],
      },
      {
        title: 'Keep the strongest cut of each moment',
        body: 'The model suggests timestamps, a score and a reason for each pick. Kinetiq moves the cuts to word boundaries and rejects a candidate if it overlaps an accepted one by two seconds or more. In automatic mode, a top score of 88 sets the cutoff for extra clips at 66. That lets a request for three highlights return one strong clip when the rest fall short.',
        shots: [],
      },
      {
        title: 'Keep the reaction in sync',
        body: 'Once the shortlist is ready, Kinetiq fetches the selected HD segments with five extra seconds on either side. I match the sound in each segment against the cached audio to correct for a download that started early or late. When the match is weak, Kinetiq uses the requested timing and warns the editor. A second Whisper pass times the captions against the actual cut, with Romanized Hinglish available for Hindi speech.',
        shots: [],
      },
      {
        title: 'Choose the frame for each scene',
        body: 'A center crop can cut the streamer out of their own highlight. I use OpenCV to track faces across sampled frames. A single speaker gets a crop that follows them. A small facecam can sit above the gameplay. When several people share the frame or the camera is hard to locate, a blurred background preserves the full shot. The creator can also choose a layout or specify the camera position.',
        shots: [],
      },
      {
        title: 'Render and check the final cut',
        body: 'FFmpeg combines the layout, title and captions, then levels the audio to −14 LUFS. Kinetiq uses a hardware encoder when available and falls back to the CPU. I save three frames from each finished clip side by side so the editor can spot a misplaced crop or a caption covering the action before watching the full export.',
        shots: [],
      },
    ],
    result: {
      title: 'A folder the creator can review',
      body: 'Kinetiq exports vertical MP4s with a title bar, timed captions and normalized audio. Each clip comes with a three-frame preview for a quick framing check. POSTING.md collects titles, captions, hashtags and source timestamps. For a closer look, clips.json records the score, layout, source resolution and audio match confidence behind each cut.',
      shots: [
        {
          src: kinetiqPostGeneration,
          alt: 'Kinetiq output summary listing two saved clips, their scores, durations, filenames and output folder',
          width: 1920,
          height: 1007,
          caption: 'From a 32-minute recording, Kinetiq picked two of nine candidate moments and saved clips lasting 40.8 and 54 seconds.',
        },
      ],
      metrics: [
        { value: '1080 × 1920', label: 'Output resolution' },
        { value: '60 fps', label: 'Maximum frame rate' },
        { value: '−14 LUFS', label: 'Default loudness target' },
      ],
    },
    stack: [
      { name: 'Python', logo: pythonLogo },
      { name: 'Rich', logo: richLogo, logoTone: 'light' },
      { name: 'yt-dlp', logo: ytDlpLogo },
      { name: 'faster-whisper', logo: whisperLogo },
      { name: 'NumPy', logo: numpyLogo, logoTone: 'dark' },
      { name: 'OpenCV', logo: opencvLogo },
      { name: 'FFmpeg', logo: ffmpegLogo },
      { name: 'FFprobe', logo: ffmpegLogo },
    ],
    takeaway: {
      line: 'The most useful edit is the one a creator can easily change.',
      body: 'A good highlight still depends on taste. Keeping the transcript, timestamps and framing decisions available makes it practical to ask for a different moment, check a cut against the original or try another layout before publishing.',
    },
  },
  {
    id: 'ghostview',
    name: 'Ghost View',
    category: 'Android · AI privacy',
    headline: 'Privacy beyond the screen.',
    description: 'Ghost View uses AI monitoring through the front camera to catch someone photographing the screen or reading over a shoulder, and blacks it out in real time.',
    summary: 'Front-camera AI that detects physical privacy threats and blacks out the screen instantly.',
    role: 'Developer',
    organization: 'Synchronicity Season 2',
    status: 'Open source',
    team: 'Independent exploration',
    scope: 'Android · AI privacy',
    metrics: [
      { value: 'Real time', label: 'Physical privacy detection through the front camera' },
      { value: 'Zero', label: 'Screenshots or recordings get through on device' },
    ],
    problem: {
      body: 'GhostView addresses a security gap known as the "analog hole." Secure messaging apps can block screenshots, but they cannot prevent someone from using another phone to photograph the screen, or from viewing sensitive content over the recipient\'s shoulder. It matters most where leaks are expensive: corporate executives sharing confidential business information, healthcare professionals handling patient records, defense and legal personnel working with classified data, and everyday users exchanging private media or personal information.',
    },
    insight: 'Apps can block screenshots. Nothing was watching for the second phone.',
    decisions: [
      {
        title: 'Watch the room without slowing the app',
        body: 'Continuously capturing frames from the front-facing camera without UI lag or excessive battery use was the first hurdle. I processed camera frames on a background thread and sent them asynchronously to the server, so the user interface remained smooth and responsive.',
        shots: [],
      },
      {
        title: 'Fast detections without the false alarms',
        body: 'Running YOLOv8 and MediaPipe together risked processing delays, so detection accuracy had to be balanced against response speed. I optimized detection thresholds and implemented filtering techniques to remove false positives, resulting in faster and more reliable detections.',
        shots: [],
      },
      {
        title: 'A blackout that never flickers',
        body: 'The app has to switch instantly between displaying content and activating the privacy blackout overlay, based on AI detections. I handled these dynamic updates with Jetpack Compose state management, allowing seamless UI recomposition with no flicker or inconsistent behavior.',
        shots: [],
      },
      {
        title: 'Locked down at the operating system level',
        body: 'Blocking native capture tools was table stakes. I integrated Android\'s FLAG_SECURE, which prevents screenshots and screen recordings while secure content is being viewed.',
        shots: [],
      },
      {
        title: 'Two real-time streams that never block each other',
        body: 'Ghost View runs two independent real-time streams at once: Firebase Firestore for messaging and a Flask API for computer vision processing. I separated these systems into independent layers so delays in AI processing would not affect messaging performance, resulting in a stable and reliable experience.',
        shots: [],
      },
    ],
    result: {
      body: 'Ghost View was built end to end for Synchronicity Season 2. It introduces a zero-trust approach to physical security: users no longer need to rely solely on the recipient\'s trustworthiness or environment. The AI continuously monitors the surroundings in the background and instantly blurs or blacks out the content whenever it detects an unauthorized person or recording device, providing seamless, proactive protection without any additional user actions.',
      changes: [
        ['Trust the recipient', 'Continuously verify the room'],
        ['Screenshots blocked', 'The analog hole closed too'],
        ['Manual caution', 'Automatic blackout'],
      ],
    },
    takeaway: {
      line: 'Zero trust should not stop at the screen.',
      body: 'Encryption protects data in transit and at rest, but the last meter of privacy — the moment content is meant for exactly one pair of eyes — had no guard. Ghost View turns the phone\'s own front camera into that guard.',
    },
    source: 'https://github.com/RaunakBis1/Synchronicity-Ghostview',
    stack: [
      { name: 'Android Studio', logo: androidStudioLogo, logoTone: 'light' },
      { name: 'Firebase', logo: firebaseLogo },
      { name: 'Flask', logo: flaskLogo },
      { name: 'OpenCV', logo: opencvLogo },
      { name: 'Cloudinary', logo: cloudinaryLogo },
      { name: 'Flask-Ask', logo: flaskLogo },
      { name: 'Kotlin', logo: kotlinLogo },
      { name: 'YOLOv3 Algorithm', logo: yoloLogo, logoTone: 'dark' },
      { name: 'Gradle', logo: gradleLogo, logoTone: 'dark' },
      { name: 'Kotlin REST API', logo: kotlinLogo },
      { name: 'Mediapipe', logo: mediapipeLogo },
    ],
    color: '#101830',
    ink: '#e8edf8',
    cover: { src: ghostCover, alt: 'Illustration of Ghost View: a phone detecting an onlooker through its front camera and blacking out the private content on screen', width: 1600, height: 1000 },
  },
  {
    id: 'bot',
    name: 'Discord AI Bot',
    category: 'Python · Discord · AI',
    headline: 'Every group chat needs a villain.',
    description: 'A Discord bot that keeps a personal roast database for every friend and calls Gemini 2.5 Flash when the scripts run dry.',
    summary: 'A per-person roast database with an AI opening act, live since January 2026.',
    role: 'Developer',
    organization: 'Personal project',
    status: 'Running in a private server',
    team: 'Solo, end to end',
    source: 'https://github.com/itzAsmit/roaster-bot',
    scope: 'Python, discord.py, Gemini 2.5 Flash, per-person roast databases, Railway and Render deployment',
    metrics: [
      { value: 'Always on', label: 'The bot that never sleeps' },
      { value: 'Built different', label: 'Automation with utility, not just vibes' },
    ],
    locked: true,
    color: '#d0e266',
    ink: '#101714',
    cover: { src: botCoverLocked, alt: 'Blurred Discord chat with a lock: the Discord AI Bot case study is password protected', width: 1600, height: 1000 },
  },
  {
    id: 'esport',
    name: 'Gaming Marathon',
    category: 'Web app · Esports',
    headline: 'A season, run end to end.',
    site: 'https://gamingmarathon.xyz',
    description: 'Gaming Marathon is a web application I architected and built solo to organize, display, track and manage elite competitive gaming tournaments and seasons — a public site where players follow the action, and an admin console that operates it.',
    summary: 'A solo-built tournament platform: a public player site, a seven-module admin console and a Supabase backend.',
    role: 'Technical architect',
    organization: 'Personal project',
    timeline: 'February to July 2026',
    status: 'Live at gamingmarathon.xyz',
    team: 'Solo, end to end',
    scope: 'React and TypeScript single-page app, admin console, Supabase Postgres, auth and storage, serverless API, CI and Vercel deployment',
    metrics: [
      { value: '2', label: 'Surfaces in one system: the player site and the admin console' },
      { value: '7', label: 'Admin modules, from games and seasons to activity logs' },
      { value: '4', label: 'Seasons carried on the platform so far' },
    ],
    problem: {
      body: 'Elite gaming seasons generate a constant stream of results: standings, rosters, fixtures, records and highlights. Communities usually run that on Discord threads, chat pins and hand-updated spreadsheets, so the season has no home — standings lag behind the games, records get lost in scroll-back, and whoever runs the league spends the evening doing data entry. Gaming Marathon was built to be that home: one platform where players follow the season and admins operate it, and nobody touches a database.',
    },
    insight: 'Players and admins need the same data in opposite shapes: one surface for glory, one for control.',
    decisions: [
      {
        title: 'A player site that reads like a season',
        body: 'The public site is ordered the way a competitor follows a season: a hero announcing the active season, a live leaderboard, game cards with results, player cards with individual stats, and a hall of fame that keeps records visible after a season ends. I kept the visual language monochrome and restrained with a single red accent, so results — not decoration — carry the page.',
        shots: [
          { src: gmLeaderboard, alt: 'The Gaming Marathon leaderboard with ranked players and their points', width: 1330, height: 887, caption: 'The live leaderboard — season standings ranked by points, reshuffled as results land' },
          { src: gmGamesCard, alt: 'Game cards listing the season games with their results', width: 1145, height: 777, caption: 'Game cards — every fixture with its kickoff time and result, grouped under its season' },
          { src: gmPlayerCard, alt: 'A player card with the competitor avatar and individual season stats', width: 1128, height: 782, caption: 'Player cards — one competitor, their avatar and the individual stats behind their rank' },
          { src: gmHallOfFame, alt: 'The hall of fame section preserving season champions and records', width: 1897, height: 887, caption: 'The hall of fame — champions and records that stay visible long after a season closes' },
        ],
      },
      {
        title: 'An admin console that operates the season',
        body: 'Everything the public site displays is managed in a separate gated console: sign-in, a dashboard, and modules for games, players, seasons, hall of fame entries, items and activity logs. Admins create games with kickoff times, open and close seasons, and edit results through forms and tables built for repetition — while an activity log records who changed what. The console is the product\u2019s back office: the season runs through it.',
        shots: [
          { src: gmAdminLogin, alt: 'The Gaming Marathon admin console login screen', width: 1895, height: 890, caption: 'Admin sign-in — the console sits behind its own gate, separate from the public site' },
          { src: gmAdminCreateGame, alt: 'The admin form for creating a game with date, time and scoring details', width: 1897, height: 891, caption: 'Creating a game — kickoff date and time, scoring and details, published straight to the player site' },
          { src: gmAdminManageSeason, alt: 'The admin panel for managing seasons and their games', width: 1897, height: 891, caption: 'Managing seasons — open a season, attach its games, then close it out and archive it' },
          { src: gmAdminActivityLogs, alt: 'The admin activity log listing recent changes made through the console', width: 1897, height: 891, caption: 'Activity logs — every admin change recorded, so the season keeps an audit trail' },
        ],
      },
      {
        title: 'One backend, two experiences',
        body: 'Both surfaces read the same Supabase Postgres database and storage buckets. Public traffic goes through a read-only serverless endpoint, while every admin action passes through token-gated API functions for login, mutations and uploads — so the browser never holds write access to the season\u2019s data. TanStack Query keeps the player site fresh without manual reloading, and the schema grew with the product across eight migrations, including making seasons first-class entities.',
        flows: [
          { label: 'A player checks the season', steps: ['Opens gamingmarathon.xyz', 'Public data endpoint', 'Supabase views', 'Live leaderboard'] },
          { label: 'An admin operates it', steps: ['Signs in', 'Token-gated mutation', 'Postgres and storage', 'Player site updates'] },
        ],
        shots: [],
      },
    ],
    result: {
      body: 'Gaming Marathon is live at gamingmarathon.xyz and has carried multiple seasons of competition. I built it alone, end to end — schema, API, admin console, player site and deployment — so the platform runs a full season lifecycle: open a season, run the games, crown the leaders, and keep their records in the hall of fame.',
      changes: [
        ['Discord pins and spreadsheets', 'One platform for the whole season'],
        ['Standings updated by hand', 'Standings that update themselves'],
        ['Records lost in scroll-back', 'A permanent hall of fame'],
      ],
    },
    takeaway: {
      line: 'Model the data for the season, then shape each surface for its reader.',
      body: 'The admin console and the player site share one schema; the design work was deciding what each audience should see — not rebuilding the data twice.',
    },
    film: { src: './films/trailer.mp4', poster: './films/gm-poster.png', captions: './films/gm.vtt', duration: '0:21' },
    stack: [
      { name: 'React', logo: reactLogo, logoTone: 'light' },
      { name: 'TypeScript', logo: typescriptLogo },
      { name: 'Vite', logo: viteLogo },
      { name: 'React Router', logo: reactRouterLogo },
      { name: 'TanStack Query', logo: tanstackLogo, logoTone: 'light' },
      { name: 'Framer Motion', logo: framerLogo },
      { name: 'Three.js', logo: threeLogo, logoTone: 'mono' },
      { name: 'Tailwind CSS', logo: tailwindLogo },
      { name: 'shadcn/ui', logo: shadcnLogo, logoTone: 'mono' },
      { name: 'Radix UI', logo: radixLogo, logoTone: 'mono' },
      { name: 'React Hook Form', logo: reactHookFormLogo },
      { name: 'Recharts', logo: rechartsLogo },
      { name: 'Supabase', logo: supabaseLogo, logoTone: 'light' },
      { name: 'Vitest', logo: vitestLogo, logoTone: 'light' },
      { name: 'Vercel', logo: vercelLogo, logoTone: 'mono' },
    ],
    color: '#f3f3ef',
    ink: '#141416',
    cover: { src: gmCover, alt: 'The Gaming Marathon website hero with Apply Now, Join Discord and Join WhatsApp buttons', width: 1892, height: 890 },
  }
]
