import { useEffect, useMemo, useState } from "react";
import "./index.css";

const DEFAULT_CATEGORIES = [
  { name: "IT & Technology", description: "Infrastructure, systems, cybersecurity, software, and technical planning." },
  { name: "Leadership & Management", description: "Team leadership, strategy, communication, and decision-making." },
  { name: "Business & Operations", description: "Workflows, efficiency, processes, and organizational planning." },
  { name: "Project Management", description: "Timelines, resources, risks, and project execution." },
  { name: "Research & Analysis", description: "Investigating topics, evaluating evidence, and identifying trends." },
  { name: "Finance", description: "Budgets, financial planning, costs, and business performance." },
  { name: "Marketing & Communications", description: "Messaging, campaigns, audiences, and brand communication." },
  { name: "General", description: "Everyday tasks and topics that don't fit another category." }
];

const DEFAULT_AUDIENCES = [
  "Myself", "Executive leadership", "My team", "Colleagues",
  "Clients", "Technical specialists", "General audience"
];

const DEFAULT_TONES = [
  "Professional", "Clear and direct", "Conversational",
  "Analytical", "Persuasive", "Executive-level", "Supportive"
];

const SLIDERS = [
  ["Creativity", "Practical", "Highly creative", "Controls how conventional or imaginative the ideas and solutions should be."],
  ["Critical thinking", "Basic analysis", "Deep analysis", "Sets how thoroughly the response should examine problems and reasoning."],
  ["Specificity", "Flexible", "Extremely specific", "Controls how precise the instructions, examples, and details should be."],
  ["Risk tolerance", "Conservative", "Experimental", "Sets whether recommendations should favor proven approaches or explore bold options."],
  ["Evidence standard", "General knowledge", "Strong evidence required", "Asks for stronger support, reliable sources, and clear uncertainty."],
  ["Recommendation style", "Neutral analysis", "Clear recommendation", "Controls whether the response mainly compares options or makes a clear recommendation."],
  ["Explanation depth", "Brief", "Very detailed", "Sets how much explanation and background the response should include."],
  ["Implementation focus", "Strategic", "Step-by-step", "Controls whether the response stays high-level or gives practical next steps."],
  ["Challenge assumptions", "Accept cautiously", "Challenge strongly", "Asks the response to test assumptions and point out weaknesses."]
];

const read = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
};

const makeId = () =>
  globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;

function Field({ label, hint, children }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      {hint && <span className="field-hint">{hint}</span>}
      {children}
    </label>
  );
}

function Stat({ label, value, note, icon }) {
  return (
    <div className="stat-card">
      <div className="stat-top">
        <span>{label}</span>
        <span className="stat-icon">{icon}</span>
      </div>
      <div className="stat-value">{value}</div>
      <div className="stat-note">{note}</div>
    </div>
  );
}

function OptionEditor({ title, options, onAdd, onRemove }) {
  const [value, setValue] = useState("");
  return (
    <div className="option-editor">
      <h3>{title}</h3>
      <div className="option-add">
        <input
          value={value}
          onChange={e => setValue(e.target.value)}
          placeholder={`Add a ${title.toLowerCase()}...`}
        />
        <button className="small-button" onClick={() => {
          if (value.trim()) {
            onAdd(value.trim());
            setValue("");
          }
        }}>Add</button>
      </div>
      <div className="option-chips">
        {options.map(option => (
          <span className="option-chip" key={option}>
            {option}
            <button onClick={() => onRemove(option)} aria-label={`Remove ${option}`}>×</button>
          </span>
        ))}
      </div>
    </div>
  );
}

function CategoryAdder({ onAdd }) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  return (
    <div className="category-adder">
      <h4>Add a custom category</h4>
      <input value={name} onChange={e => setName(e.target.value)} placeholder="Category name" />
      <textarea rows="2" value={description} onChange={e => setDescription(e.target.value)} placeholder="Describe what this category covers..." />
      <button className="small-button" onClick={() => {
        if (!name.trim() || !description.trim()) return;
        onAdd({ name: name.trim(), description: description.trim() });
        setName("");
        setDescription("");
      }}>Add category</button>
    </div>
  );
}

function makePrompt(data) {
  const level = (value, low, high) =>
    value <= 3 ? low : value >= 8 ? high : "Use a balanced approach.";

  const instructions = [
    `Creativity: ${level(data.sliders[0], "Prioritize practical, proven ideas.", "Explore original and creative possibilities.")}`,
    `Critical thinking: ${level(data.sliders[1], "Use straightforward analysis.", "Examine the issue deeply, including trade-offs and implications.")}`,
    `Specificity: ${level(data.sliders[2], "Allow flexibility where appropriate.", "Be precise and explicit; avoid vague instructions.")}`,
    `Risk tolerance: ${level(data.sliders[3], "Favor conservative, lower-risk approaches.", "Consider experimental approaches while explaining their risks.")}`,
    `Evidence: ${level(data.sliders[4], "Use general knowledge where appropriate.", "Prioritize reliable evidence and distinguish facts from assumptions.")}`,
    `Recommendations: ${level(data.sliders[5], "Present neutral analysis.", "Give a clear recommendation and explain why.")}`,
    `Explanation: ${level(data.sliders[6], "Keep explanations concise.", "Provide thorough explanations and useful context.")}`,
    `Implementation: ${level(data.sliders[7], "Focus on strategy and direction.", "Include actionable steps and practical considerations.")}`,
    `Assumptions: ${level(data.sliders[8], "Flag questionable assumptions.", "Actively challenge assumptions and identify blind spots.")}`
  ];

  return `ROLE
Act as a knowledgeable ${data.category} professional.

OBJECTIVE
${data.task}

CONTEXT
${data.context.trim() || "No additional context provided. Identify important missing information rather than guessing."}

AUDIENCE
Write for: ${data.audience}.

APPROACH AND TONE
Use a ${data.tone.toLowerCase()} tone.
${data.approach.trim() || "Use clear reasoning and organize the response logically."}

RESPONSE REQUIREMENTS
- Output format: ${data.format}.
- Detail level: ${data.detail}.
- Technical depth: ${data.technical}.
- Address the audience's needs and knowledge level.
- Make important assumptions explicit.
- Do not invent facts, sources, or certainty.
- Identify important limitations or missing information.

WORKING PREFERENCES
${instructions.map(item => "- " + item).join("\n")}

QUALITY CHECK
Before responding, check that the result answers the objective, follows the requested format, is clear and useful, and identifies important limitations.`;
}export default function App() {
  const [page, setPage] = useState("Dashboard");
  const [prompts, setPrompts] = useState(() => read("rp-prompts", []));
  const [folders, setFolders] = useState(() => read("rp-folders", ["Work", "Ideas", "Projects"]));
  const [categories, setCategories] = useState(() => read("rp-categories", DEFAULT_CATEGORIES));
  const [audiences, setAudiences] = useState(() => read("rp-audiences", DEFAULT_AUDIENCES));
  const [tones, setTones] = useState(() => read("rp-tones", DEFAULT_TONES));

  const [task, setTask] = useState("");
  const [context, setContext] = useState("");
  const [category, setCategory] = useState("IT & Technology");
  const [audience, setAudience] = useState("Myself");
  const [tone, setTone] = useState("Professional");
  const [format, setFormat] = useState("Structured sections with headings");
  const [detail, setDetail] = useState("Detailed");
  const [technical, setTechnical] = useState("Professional");
  const [approach, setApproach] = useState("");
  const [sliders, setSliders] = useState([5, 7, 7, 3, 8, 7, 6, 7, 7]);

  const [generated, setGenerated] = useState("");
  const [selectedFolder, setSelectedFolder] = useState("Unfiled");
  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState("");
  const [libraryFolder, setLibraryFolder] = useState("All");
  const [promptA, setPromptA] = useState("");
  const [promptB, setPromptB] = useState("");
  const [toast, setToast] = useState("");

  useEffect(() => localStorage.setItem("rp-prompts", JSON.stringify(prompts)), [prompts]);
  useEffect(() => localStorage.setItem("rp-folders", JSON.stringify(folders)), [folders]);
  useEffect(() => localStorage.setItem("rp-categories", JSON.stringify(categories)), [categories]);
  useEffect(() => localStorage.setItem("rp-audiences", JSON.stringify(audiences)), [audiences]);
  useEffect(() => localStorage.setItem("rp-tones", JSON.stringify(tones)), [tones]);

  const showToast = message => {
    setToast(message);
    window.setTimeout(() => setToast(""), 2200);
  };

  const selectedCategory = categories.find(item => item.name === category);

  const weekCount = useMemo(() => {
    const monday = new Date();
    monday.setHours(0, 0, 0, 0);
    monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
    return prompts.filter(p => new Date(p.createdAt) >= monday).length;
  }, [prompts]);

  const recentPrompts = useMemo(
    () => [...prompts].sort((a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt)).slice(0, 5),
    [prompts]
  );

  const filteredPrompts = useMemo(() => prompts.filter(p => {
    const matchesSearch = `${p.title} ${p.text}`.toLowerCase().includes(search.toLowerCase());
    const matchesFolder = libraryFolder === "All" ||
      (libraryFolder === "Unfiled" ? !p.folder : p.folder === libraryFolder);
    return matchesSearch && matchesFolder;
  }), [prompts, search, libraryFolder]);

  const addOption = (setter, current, value) => {
    if (!current.includes(value)) setter([...current, value]);
  };

  const removeOption = (setter, current, value) => {
    if (current.length <= 1) return showToast("Keep at least one option.");
    setter(current.filter(item => item !== value));
  };

  const generate = () => {
    if (!task.trim()) return showToast("Add a task or objective first.");
    setGenerated(makePrompt({
      task, context, category, audience, tone, format,
      detail, technical, approach, sliders
    }));
    setEditingId(null);
    showToast("Your prompt is ready.");
  };

  const savePrompt = () => {
    if (!generated.trim()) return showToast("Generate a prompt first.");
    const now = new Date().toISOString();
    const folder = selectedFolder === "Unfiled" ? "" : selectedFolder;

    if (editingId) {
      setPrompts(old => old.map(p => p.id === editingId
        ? { ...p, text: generated, folder, updatedAt: now }
        : p));
      setEditingId(null);
      showToast("Prompt updated.");
    } else {
      setPrompts(old => [{
        id: makeId(),
        title: task.trim().slice(0, 48) || "Untitled prompt",
        text: generated,
        folder,
        favorite: false,
        createdAt: now,
        updatedAt: now
      }, ...old]);
      showToast("Prompt saved.");
    }
  };

  const openPrompt = prompt => {
    setGenerated(prompt.text);
    setTask(prompt.title);
    setSelectedFolder(prompt.folder || "Unfiled");
    setEditingId(prompt.id);
    setPage("Generator");
  };

  const deletePrompt = id => {
    setPrompts(old => old.filter(p => p.id !== id));
    showToast("Prompt deleted.");
  };

  const toggleFavorite = id => {
    setPrompts(old => old.map(p => p.id === id ? { ...p, favorite: !p.favorite } : p));
  };

  const addFolder = () => {
    const name = window.prompt("Name your new folder:");
    if (name?.trim() && !folders.includes(name.trim())) {
      setFolders(old => [...old, name.trim()]);
      showToast("Folder created.");
    }
  };

  const deleteFolder = name => {
    if (!window.confirm(`Delete "${name}"? Prompts inside will move to Unfiled.`)) return;
    setFolders(old => old.filter(f => f !== name));
    setPrompts(old => old.map(p => p.folder === name ? { ...p, folder: "" } : p));
    if (libraryFolder === name) setLibraryFolder("All");
  };

  const exportBackup = () => {
    const data = { prompts, folders, categories, audiences, tones };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "raikarprompting-backup.json";
    link.click();
    URL.revokeObjectURL(url);
    showToast("Backup exported.");
  };

  const importBackup = event => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        if (!Array.isArray(data.prompts) || !Array.isArray(data.folders)) throw new Error();
        setPrompts(data.prompts);
        setFolders(data.folders);
        if (Array.isArray(data.categories)) setCategories(data.categories);
        if (Array.isArray(data.audiences)) setAudiences(data.audiences);
        if (Array.isArray(data.tones)) setTones(data.tones);
        showToast("Backup imported.");
      } catch {
        showToast("That backup file could not be read.");
      }
    };
    reader.readAsText(file);
    event.target.value = "";
  };

  const checkPrompt = text => {
    const checks = [
      ["Clear objective", /objective|goal|task|create|write|analyze|analyse|explain|develop/i.test(text)],
      ["Context", /context|background|situation|currently/i.test(text)],
      ["Audience", /audience|reader|team|customer|executive|user/i.test(text)],
      ["Specific instructions", /must|should|include|avoid|requirement|ensure/i.test(text)],
      ["Output format", /format|bullet|table|report|heading|list/i.test(text)],
      ["Quality check", /quality|review|check|assumption|limitation|evidence/i.test(text)]
    ];
    return { checks, score: checks.filter(item => item[1]).length };
  };

  const resultA = checkPrompt(promptA);
  const resultB = checkPrompt(promptB);
  const comparison = resultA.score === resultB.score
    ? "Both prompts have the same structural score."
    : resultA.score > resultB.score
      ? "Prompt A has the stronger structure."
      : "Prompt B has the stronger structure.";

  const navItems = [
    ["Dashboard", "⌂"], ["Generator", "✳"], ["Library", "▤"],
    ["Comparer", "⇄"], ["Quick Guide", "◎"], ["Settings", "⚙"]
  ];  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">R<span>.</span></div>
          <div><strong>RAIKAR</strong><small>PROMPTING</small></div>
        </div>
        <div className="side-label">WORKSPACE</div>
        <nav>
          {navItems.map(([name, icon]) => (
            <button key={name} className={`nav-item ${page === name ? "active" : ""}`} onClick={() => setPage(name)}>
              <span className="nav-icon">{icon}</span>{name}
              {name === "Library" && <span className="nav-count">{prompts.length}</span>}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div><span className="status-dot" /> Local workspace</div>
          <p>Your prompts are saved in this browser.</p>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="breadcrumb">WORKSPACE <span>/</span> {page.toUpperCase()}</div>
          <div className="topbar-right"><span className="live-dot" /> PERSONAL WORKSPACE</div>
        </header>

        {page === "Dashboard" && (
          <section className="page-content">
            <div className="hero">
              <div className="eyebrow"><span className="blue-line" /> YOUR AI WORKSPACE</div>
              <h1>Lead better.<br /><span>Prompt smarter.</span></h1>
              <p>Turn ideas into clear instructions. Build better prompts, organize your thinking, and get more useful results from AI.</p>
              <button className="primary-button" onClick={() => setPage("Generator")}>Create a prompt <span>↗</span></button>
              <div className="hero-orbit orbit-one" />
              <div className="hero-orbit orbit-two" />
              <div className="hero-symbol">R<span>.</span></div>
            </div>

            <div className="section-heading">
              <div><div className="eyebrow">YOUR WORKSPACE</div><h2>Activity overview</h2></div>
              <span className="muted">Based on this browser's saved data</span>
            </div>
            <div className="stats-grid">
              <Stat label="Total prompts created" value={prompts.length} note="All saved prompts" icon="✳" />
              <Stat label="Created this week" value={weekCount} note="Since Monday" icon="↗" />
              <Stat label="Favorites" value={prompts.filter(p => p.favorite).length} note="Prompts you starred" icon="☆" />
              <Stat label="Folders" value={folders.length} note="Your organization system" icon="▤" />
            </div>

            <div className="dashboard-grid">
              <div className="panel">
                <div className="panel-heading">
                  <div><div className="eyebrow">KEEP MOVING</div><h3>Recent prompts</h3></div>
                  <button className="text-button" onClick={() => setPage("Library")}>View library ↗</button>
                </div>
                {recentPrompts.length === 0 ? (
                  <div className="empty-state">
                    <div className="empty-icon">✳</div>
                    <strong>No prompts yet</strong>
                    <p>Your recently saved prompts will show up here.</p>
                    <button className="secondary-button" onClick={() => setPage("Generator")}>Build your first prompt</button>
                  </div>
                ) : recentPrompts.map(p => (
                  <div className="recent-row" key={p.id}>
                    <div className="recent-icon">✳</div>
                    <button className="recent-title" onClick={() => openPrompt(p)}>
                      <strong>{p.title}</strong>
                      <small>{p.folder || "Unfiled"} · {new Date(p.createdAt).toLocaleDateString()}</small>
                    </button>
                    <span className="recent-arrow">↗</span>
                  </div>
                ))}
              </div>
              <div className="panel shortcuts-panel">
                <div className="eyebrow">TOOLS</div><h3>Build your workflow</h3>
                <button className="shortcut" onClick={() => setPage("Generator")}><span>✳</span><div><strong>Prompt Generator</strong><small>Build a detailed, ready-to-use prompt.</small></div><b>↗</b></button>
                <button className="shortcut" onClick={() => setPage("Comparer")}><span>⇄</span><div><strong>Prompt Comparer</strong><small>Compare structure and clarity.</small></div><b>↗</b></button>
                <button className="shortcut" onClick={() => setPage("Quick Guide")}><span>◎</span><div><strong>Quick Guide</strong><small>Learn a repeatable prompting method.</small></div><b>↗</b></button>
              </div>
            </div>
            <div className="privacy-note"><span>ⓘ</span><p><strong>Privacy reminder:</strong> Avoid entering confidential company information, passwords, personal data, or sensitive business details into prompts or external AI tools.</p></div>
          </section>
        )}

        {page === "Generator" && (
          <section className="page-content">
            <div className="page-intro">
              <div className="eyebrow">PROMPT WORKSHOP</div>
              <h1>Prompt <span>Generator</span></h1>
              <p>Define what you need. Tune the approach. Get a structured prompt you can use with your preferred AI tool.</p>
            </div>
            <div className="generator-layout">
              <div className="panel form-panel">
                <div className="panel-heading"><div><div className="eyebrow">01 / THE BRIEF</div><h3>What are you working on?</h3></div><span className="step-number">01</span></div>
                <Field label="Task or objective" hint="Describe what you want the AI to do.">
                  <textarea rows="4" value={task} onChange={e => setTask(e.target.value)} placeholder="Example: Develop a practical plan to improve our IT service management process..." />
                </Field>
                <Field label="Professional category" hint="Choose the area of expertise that best matches your task.">
                  <select value={category} onChange={e => setCategory(e.target.value)}>
                    {categories.map(c => <option key={c.name} value={c.name}>{c.name}</option>)}
                  </select>
                  {selectedCategory && <div className="category-description"><span>ⓘ</span>{selectedCategory.description}</div>}
                </Field>
                <Field label="Target audience" hint="Who will read or use the response?">
                  <select value={audience} onChange={e => setAudience(e.target.value)}>
                    {audiences.map(x => <option key={x}>{x}</option>)}
                  </select>
                </Field>
                <Field label="Context" hint="Add background, constraints, or details that would help the AI understand the situation.">
                  <textarea rows="3" value={context} onChange={e => setContext(e.target.value)} placeholder="Relevant background, goals, constraints, current situation..." />
                </Field>
                <div className="two-fields">
                  <Field label="Tone"><select value={tone} onChange={e => setTone(e.target.value)}>{tones.map(x => <option key={x}>{x}</option>)}</select></Field>
                  <Field label="Output format"><select value={format} onChange={e => setFormat(e.target.value)}>{["Structured sections with headings", "Bullet-point list", "Executive summary", "Step-by-step plan", "Table", "Detailed report", "Email or message", "Presentation outline"].map(x => <option key={x}>{x}</option>)}</select></Field>
                  <Field label="Detail level"><select value={detail} onChange={e => setDetail(e.target.value)}>{["Brief", "Moderate", "Detailed", "Comprehensive"].map(x => <option key={x}>{x}</option>)}</select></Field>
                  <Field label="Technical depth"><select value={technical} onChange={e => setTechnical(e.target.value)}>{["Beginner-friendly", "General", "Professional", "Highly technical"].map(x => <option key={x}>{x}</option>)}</select></Field>
                </div>
                <Field label="Additional approach instructions" hint="Optional: tell the AI how you want it to approach the task.">
                  <textarea rows="2" value={approach} onChange={e => setApproach(e.target.value)} placeholder="Example: Consider both short-term improvements and long-term strategy..." />
                </Field>
                <div className="panel-heading slider-heading">
                  <div><div className="eyebrow">02 / FINE-TUNE</div><h3>Adjust the approach</h3><p className="muted">These settings shape the prompt instructions; they do not directly control the AI model.</p></div>
                </div>
                <div className="sliders-list">
                  {SLIDERS.map(([name, low, high, description], index) => (
                    <div className="slider-item" key={name}>
                      <div className="slider-title"><strong>{name}</strong><span>{sliders[index]}/10</span></div>
                      <p>{description}</p>
                      <input type="range" min="1" max="10" value={sliders[index]} onChange={e => setSliders(old => old.map((v, i) => i === index ? Number(e.target.value) : v))} />
                      <div className="slider-labels"><span>{low}</span><span>{high}</span></div>
                    </div>
                  ))}
                </div>
                <button className="primary-button full-button" onClick={generate}>Generate prompt <span>✳</span></button>
              </div>              <div className="panel output-panel">
                <div className="panel-heading"><div><div className="eyebrow">03 / YOUR RESULT</div><h3>Generated prompt</h3></div><span className="output-indicator">READY TO BUILD</span></div>
                {generated ? (
                  <>
                    <p className="output-help">Review and edit your prompt below. Copy and Save will use your edited version.</p>
                    <textarea className="generated-text" value={generated} onChange={e => setGenerated(e.target.value)} rows="22" />
                    <Field label="Save to folder">
                      <select value={selectedFolder} onChange={e => setSelectedFolder(e.target.value)}>
                        <option>Unfiled</option>{folders.map(f => <option key={f}>{f}</option>)}
                      </select>
                    </Field>
                    <div className="output-actions">
                      <button className="primary-button" onClick={() => { navigator.clipboard.writeText(generated); showToast("Prompt copied."); }}>Copy prompt ↗</button>
                      <button className="secondary-button" onClick={savePrompt}>{editingId ? "Update saved prompt" : "Save prompt"}</button>
                    </div>
                    <p className="output-disclaimer">This tool creates prompt instructions. It does not connect to an AI service or generate the AI's final answer.</p>
                  </>
                ) : (
                  <div className="empty-output"><div className="output-orb">✳</div><h3>Your prompt will appear here.</h3><p>Complete the brief and adjust the sliders, then generate your prompt.</p></div>
                )}
              </div>
            </div>
          </section>
        )}

        {page === "Library" && (
          <section className="page-content">
            <div className="page-intro"><div className="eyebrow">YOUR KNOWLEDGE BASE</div><h1>Prompt <span>Library</span></h1><p>Save, organize, revisit, and improve your prompts.</p></div>
            <div className="library-toolbar">
              <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search your prompts..." />
              <select value={libraryFolder} onChange={e => setLibraryFolder(e.target.value)}>
                <option>All</option><option>Unfiled</option>{folders.map(f => <option key={f}>{f}</option>)}
              </select>
              <button className="secondary-button" onClick={addFolder}>＋ New folder</button>
            </div>
            <div className="folder-strip">
              <button className={`folder-pill ${libraryFolder === "All" ? "selected" : ""}`} onClick={() => setLibraryFolder("All")}>All prompts <b>{prompts.length}</b></button>
              <button className={`folder-pill ${libraryFolder === "Unfiled" ? "selected" : ""}`} onClick={() => setLibraryFolder("Unfiled")}>Unfiled <b>{prompts.filter(p => !p.folder).length}</b></button>
              {folders.map(f => <div className="folder-pill-wrap" key={f}>
                <button className={`folder-pill ${libraryFolder === f ? "selected" : ""}`} onClick={() => setLibraryFolder(f)}>▤ {f} <b>{prompts.filter(p => p.folder === f).length}</b></button>
                <button className="folder-delete" onClick={() => deleteFolder(f)}>×</button>
              </div>)}
            </div>
            <div className="library-list">
              {filteredPrompts.length === 0 ? (
                <div className="panel empty-state"><div className="empty-icon">▤</div><strong>No prompts found</strong><p>Try another search or create a prompt in the Generator.</p><button className="primary-button" onClick={() => setPage("Generator")}>Create a prompt</button></div>
              ) : filteredPrompts.map(p => (
                <div className="library-card" key={p.id}>
                  <div className="library-card-icon">✳</div>
                  <div className="library-card-main">
                    <h3>{p.title}</h3>
                    <p>{p.text.slice(0, 170).replace(/\n/g, " ")}{p.text.length > 170 ? "…" : ""}</p>
                    <small>{p.folder || "Unfiled"} · Created {new Date(p.createdAt).toLocaleDateString()}</small>
                  </div>
                  <div className="library-card-actions">
                    <button title="Favorite" onClick={() => toggleFavorite(p.id)} className={p.favorite ? "favorited" : ""}>{p.favorite ? "★" : "☆"}</button>
                    <button title="Copy" onClick={() => { navigator.clipboard.writeText(p.text); showToast("Prompt copied."); }}>⧉</button>
                    <button title="Edit" onClick={() => openPrompt(p)}>↗</button>
                    <button title="Delete" onClick={() => { if (window.confirm("Delete this prompt?")) deletePrompt(p.id); }}>×</button>
                  </div>
                </div>
              ))}
            </div>
            <div className="backup-panel panel">
              <div><strong>Library backup</strong><p>Export your prompts and settings, or import a previous backup.</p></div>
              <div className="backup-actions">
                <button className="secondary-button" onClick={exportBackup}>Export backup ↓</button>
                <label className="secondary-button import-label">Import backup ↑<input type="file" accept=".json,application/json" onChange={importBackup} /></label>
              </div>
            </div>
          </section>
        )}

        {page === "Comparer" && (
          <section className="page-content">
            <div className="page-intro"><div className="eyebrow">PROMPT QUALITY STUDIO</div><h1>Prompt <span>Comparer</span></h1><p>Compare two prompts using a consistent structural checklist.</p></div>
            <div className="compare-grid">
              <div className="panel"><div className="eyebrow">PROMPT A</div><h3>First prompt</h3><textarea rows="14" value={promptA} onChange={e => setPromptA(e.target.value)} placeholder="Paste your first prompt here..." /></div>
              <div className="panel"><div className="eyebrow">PROMPT B</div><h3>Second prompt</h3><textarea rows="14" value={promptB} onChange={e => setPromptB(e.target.value)} placeholder="Paste your second prompt here..." /></div>
            </div>
            <div className="panel compare-results">
              <div className="eyebrow">STRUCTURAL REVIEW</div><h2>Comparison results</h2>
              <p className="muted">This is an automated checklist, not an AI assessment of meaning or accuracy.</p>
              <div className="compare-scores">
                {[["Prompt A", resultA], ["Prompt B", resultB]].map(([name, result]) => (
                  <div className="score-card" key={name}><span>{name}</span><strong>{name === "Prompt A" ? (promptA.trim() ? `${result.score}/6` : "—") : (promptB.trim() ? `${result.score}/6` : "—")}</strong><div className="score-track"><i style={{ width: `${result.score / 6 * 100}%` }} /></div></div>
                ))}
              </div>
              <h3>{promptA.trim() && promptB.trim() ? comparison : "Add both prompts to compare them."}</h3>
              <div className="check-grid">
                {[["Prompt A", resultA, promptA], ["Prompt B", resultB, promptB]].map(([name, result, text]) => (
                  <div key={name}><h4>{name}</h4>{result.checks.map(([label, passed]) => <div className="check-row" key={label}><span className={passed && text.trim() ? "check-yes" : "check-no"}>{passed && text.trim() ? "✓" : "–"}</span>{label}</div>)}</div>
                ))}
              </div>
              <p className="output-disclaimer">This checklist looks for structural signals. It does not understand the prompt's full meaning or guarantee that one prompt will perform better.</p>
            </div>
          </section>
        )}        {page === "Quick Guide" && (
          <section className="page-content">
            <div className="page-intro"><div className="eyebrow">THE PROMPTING PLAYBOOK</div><h1>Quick <span>Guide</span></h1><p>A repeatable six-step method for writing clearer, more useful prompts.</p></div>
            <div className="guide-layout">
              <div className="guide-steps">
                {[
                  ["01", "Define the objective", "State exactly what you want the AI to accomplish. Start with a clear action and desired result."],
                  ["02", "Establish the context", "Provide relevant background, constraints, goals, and what has already been tried."],
                  ["03", "Identify the audience", "Explain who will read or use the result. Include their role and level of knowledge."],
                  ["04", "Set the expectations", "Specify tone, format, length, technical depth, and any requirements or boundaries."],
                  ["05", "Request critical thinking", "Ask the AI to examine assumptions, risks, trade-offs, alternatives, and supporting evidence."],
                  ["06", "Review and refine", "Check the output. Correct misunderstandings, add missing context, and improve the prompt."]
                ].map(([number, title, description]) => (
                  <div className="guide-step" key={number}>
                    <div className="guide-number">{number}</div>
                    <div><h3>{title}</h3><p>{description}</p></div>
                  </div>
                ))}
              </div>
              <div className="panel guide-side">
                <div className="eyebrow">EXAMPLE</div><h3>Weak vs. strong prompt</h3>
                <div className="example-box weak"><span>WEAK</span><p>"Help me improve our IT operations."</p></div>
                <div className="example-box strong"><span>STRONGER</span><p>"Act as an IT operations advisor. Identify five practical ways to improve incident response in a mid-sized organization. Consider team capacity, service reliability, cost, and implementation effort. Present recommendations in a table with expected benefits, risks, and first steps."</p></div>
                <div className="eyebrow guide-tip-label">QUICK TIPS</div>
                <ul className="tip-list">
                  <li>Give the AI a clear role when expertise matters.</li>
                  <li>Break complicated tasks into smaller steps.</li>
                  <li>Ask it to state assumptions instead of guessing.</li>
                  <li>Request options and trade-offs before deciding.</li>
                  <li>Review important facts and verify sources.</li>
                </ul>
              </div>
            </div>
            <div className="panel leadership-panel">
              <div className="eyebrow">PROMPTING AS A LEADERSHIP SKILL</div>
              <h2>Clearer thinking. Better decisions.</h2>
              <div className="leadership-grid">
                <div><strong>01 / Communication</strong><p>Clear prompts encourage clear objectives, expectations, and communication.</p></div>
                <div><strong>02 / Analysis</strong><p>Asking for assumptions, evidence, and trade-offs can reveal gaps in reasoning.</p></div>
                <div><strong>03 / Decisions</strong><p>Structured comparisons can help leaders evaluate options before making decisions.</p></div>
              </div>
            </div>
          </section>
        )}

        {page === "Settings" && (
          <section className="page-content">
            <div className="page-intro"><div className="eyebrow">PERSONALIZE YOUR WORKSPACE</div><h1>Workspace <span>Settings</span></h1><p>Manage the dropdown options used in your Prompt Generator.</p></div>
            <div className="settings-grid">
              <div className="panel">
                <h3>Professional categories</h3>
                <p className="muted">Add categories that match your work. Each category has its own description.</p>
                {categories.map(c => (
                  <div className="setting-option" key={c.name}>
                    <div><strong>{c.name}</strong><small>{c.description}</small></div>
                    <button onClick={() => {
                      if (categories.length <= 1) return showToast("Keep at least one category.");
                      const remaining = categories.filter(x => x.name !== c.name);
                      setCategories(remaining);
                      if (category === c.name) setCategory(remaining[0].name);
                    }}>×</button>
                  </div>
                ))}
                <CategoryAdder onAdd={item => {
                  if (categories.some(c => c.name.toLowerCase() === item.name.toLowerCase())) return showToast("That category already exists.");
                  setCategories(old => [...old, item]);
                  showToast("Category added.");
                }} />
              </div>
              <div className="panel">
                <h3>Target audiences</h3>
                <p className="muted">Choose who the AI should write for.</p>
                <OptionEditor title="Audience" options={audiences} onAdd={v => addOption(setAudiences, audiences, v)} onRemove={v => removeOption(setAudiences, audiences, v)} />
              </div>
              <div className="panel">
                <h3>Tones</h3>
                <p className="muted">Set the writing styles available in the Generator.</p>
                <OptionEditor title="Tone" options={tones} onAdd={v => addOption(setTones, tones, v)} onRemove={v => removeOption(setTones, tones, v)} />
              </div>
              <div className="panel settings-info">
                <div className="eyebrow">YOUR DATA</div>
                <h3>Local browser storage</h3>
                <p>Your prompts, folders, and custom options are stored in this browser. They are not automatically synced to other devices.</p>
                <button className="secondary-button" onClick={exportBackup}>Export a backup ↓</button>
                <label className="secondary-button import-label">Import a backup ↑<input type="file" accept=".json,application/json" onChange={importBackup} /></label>
              </div>
            </div>
            <div className="privacy-note"><span>ⓘ</span><p>Avoid entering confidential company information, passwords, or sensitive personal details into this app or external AI tools.</p></div>
          </section>
        )}

        <footer className="footer">RAIKARPROMPTING <span>·</span> LEAD BETTER. PROMPT SMARTER.</footer>
      </main>
      {toast && <div className="toast">{toast}</div>}
    </div>
  );
} 