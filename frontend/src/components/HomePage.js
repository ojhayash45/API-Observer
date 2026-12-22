import { useState } from "react";
import { Activity, ArrowDown, ArrowRight, BarChart3, Check, Clock3, GitBranch, Layers3, LockKeyhole, LogOut, Radio, Send, ShieldCheck, Waypoints, Zap } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const workflow = [
  {
    number: "01",
    icon: Send,
    title: "Build a request",
    description: "Choose an HTTP method, enter an endpoint, and add headers or a JSON body in the API Builder.",
  },
  {
    number: "02",
    icon: Radio,
    title: "Run it safely",
    description: "Send the request with sensible timeout and response-size limits, then inspect the result.",
  },
  {
    number: "03",
    icon: GitBranch,
    title: "Follow the trace",
    description: "See how work moves between services with distributed trace context and a visual timeline.",
  },
  {
    number: "04",
    icon: BarChart3,
    title: "Learn from the data",
    description: "Review request history, latency, failures, and service metrics in one observability workspace.",
  },
];

const benefits = [
  {
    icon: Waypoints,
    title: "See the whole request",
    description: "Follow a request across service boundaries instead of guessing where time or errors came from.",
  },
  {
    icon: Activity,
    title: "Turn traffic into insight",
    description: "Explore execution history and useful latency, status, and failure analytics.",
  },
  {
    icon: ShieldCheck,
    title: "Safer by design",
    description: "Request execution applies target validation, redirect checks, timeouts, and response limits.",
  },
  {
    icon: Layers3,
    title: "One connected toolkit",
    description: "Bring API testing, dashboards, traces, and a multi-service demo flow together.",
  },
];

function ProductPreview() {
  return (
    <div className="home-preview" aria-label="Illustration of an API request and its distributed trace">
      <div className="preview-window">
        <div className="preview-topbar">
          <div className="preview-dots" aria-hidden="true"><i /><i /><i /></div>
          <span>API Observer / Trace explorer</span>
          <span className="preview-live"><i /> LIVE</span>
        </div>
        <div className="preview-request">
          <span className="preview-method">POST</span>
          <code>/orders</code>
          <span className="preview-status"><Check size={13} /> 200 OK</span>
        </div>
        <div className="preview-summary">
          <div><span>TRACE DURATION</span><strong>2.04 <small>sec</small></strong></div>
          <div><span>SERVICES</span><strong>3 <small>services</small></strong></div>
          <div><span>STATUS</span><strong className="preview-good">Success</strong></div>
        </div>
        <div className="preview-timeline">
          <div className="timeline-heading"><span>Service timeline</span><span>0 ms <b /> 2,000 ms</span></div>
          <div className="timeline-row">
            <span className="timeline-node node-teal" />
            <span className="timeline-label">order-service</span>
            <div className="timeline-track"><i className="bar-order" /></div>
            <small>2.04 s</small>
          </div>
          <div className="timeline-row timeline-child">
            <span className="timeline-node node-blue" />
            <span className="timeline-label">payment-service</span>
            <div className="timeline-track"><i className="bar-payment" /></div>
            <small>1.82 s</small>
          </div>
          <div className="timeline-row timeline-child">
            <span className="timeline-node node-violet" />
            <span className="timeline-label">inventory-service</span>
            <div className="timeline-track"><i className="bar-inventory" /></div>
            <small>0.30 s</small>
          </div>
        </div>
      </div>
      <div className="preview-float-card">
        <span className="preview-float-icon"><Clock3 size={16} /></span>
        <span><small>TRACE CAPTURED</small><strong>Every hop, in context</strong></span>
        <Check size={17} className="preview-float-check" />
      </div>
      <div className="preview-orbit preview-orbit-one" />
      <div className="preview-orbit preview-orbit-two" />
    </div>
  );
}

export default function HomePage() {
  const { user, logout } = useAuth();
  const [logoutError, setLogoutError] = useState("");

  const handleLogout = async () => {
    setLogoutError("");
    try {
      await logout();
    } catch (error) {
      setLogoutError(error.response?.data?.error || "Unable to log out. Please try again.");
    }
  };

  return (
    <div className="home-page">
      <header className="home-header">
        <Link className="home-brand" to="/" aria-label="API Observer home">
          <span className="home-brand-mark"><Activity size={21} strokeWidth={2.5} /></span>
          <span>API<span className="brand-accent">Observer</span><small>TEST · TRACE · UNDERSTAND</small></span>
        </Link>
        <nav className="home-nav" aria-label="Main navigation">
          <a href="#overview">Overview</a>
          <a href="#workflow">Workflow</a>
          <a href="#benefits">Why API Observer</a>
        </nav>
        <div className="home-auth-actions">
          {user ? (
            <>
              <span className="home-user-greeting">Hi, {user.name}</span>
              <Link className="home-login" to="/dashboard">Workspace</Link>
              <button className="home-register" type="button" onClick={handleLogout}>Log out <LogOut size={15} /></button>
            </>
          ) : (
            <>
              <Link className="home-login" to="/login">Log in</Link>
              <Link className="home-register" to="/register">Register <ArrowRight size={15} /></Link>
            </>
          )}
        </div>
      </header>
      {logoutError && <div className="error-state home-logout-error" role="alert">{logoutError}</div>}

      <main>
        <section className="home-hero" id="overview">
          <div className="home-hero-copy">
            <div className="home-proof-points">
              <span><Check size={15} /> Request history</span>
              <span><Check size={15} /> End-to-end traces</span>
              <span><Check size={15} /> Live metrics</span>
            </div>
            <h1><span>Understand every request.</span><br />See every service.</h1>
            <p className="home-hero-description">
              API Observer brings API execution, performance analytics, and distributed tracing into one clear workspace—so you can find out what happened and why.
            </p>
            <div className="home-hero-actions">
              <Link className="home-primary-button" to="/builder">Explore the API builder <ArrowRight size={17} /></Link>
              <a className="home-secondary-link" href="#workflow"><span><ArrowDown size={16} /></span> See how it works</a>
            </div>
          </div>
        </section>
        <section className="showcase" aria-label="API Observer preview">
          <div className="showcase-copy">
            <span className="home-section-eyebrow">API testing meets observability</span>
            <h2>One request.<br /><span>Every step in view.</span></h2>
            <p>Follow a request through the order, payment and inventory services. See how long each step took and where the time went.</p>
          </div>
          <ProductPreview />
        </section>

        <section className="home-workflow section-shell" id="workflow">
          <div className="home-section-heading">
            <span className="home-section-eyebrow">FROM REQUEST TO ROOT CAUSE</span>
            <h2>A clearer workflow <span>for your APIs.</span></h2>
            <p>Go from a single API call to a full picture of how your services performed.</p>
          </div>
          <div className="workflow-grid">
            {workflow.map(({ number, icon: Icon, title, description }) => (
              <article className="workflow-card" key={number}>
                <div className="workflow-card-top"><span>{number}</span><Icon size={20} /></div>
                <h3>{title}</h3>
                <p>{description}</p>
                {number !== "04" && <div className="workflow-connector" aria-hidden="true"><ArrowRight size={15} /></div>}
              </article>
            ))}
          </div>
        </section>

        <section className="home-benefits section-shell" id="benefits">
          <div className="benefits-intro">
            <span className="home-section-eyebrow">WHY API OBSERVER</span>
            <h2>Less guesswork.<br /><span>More understanding.</span></h2>
            <p>When testing and observability work together, it’s easier to spot bottlenecks, diagnose failures, and improve the services behind every API.</p>
            <Link className="home-text-link" to="/dashboard">Take a look inside <ArrowRight size={16} /></Link>
          </div>
          <div className="benefits-grid">
            {benefits.map(({ icon: Icon, title, description }) => (
              <article className="benefit-card" key={title}>
                <span className="benefit-icon"><Icon size={19} /></span>
                <h3>{title}</h3>
                <p>{description}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="home-cta">
          <div className="home-cta-icon"><Zap size={21} /></div>
          <div>
            <span className="home-section-eyebrow">READY WHEN YOU ARE</span>
            <h2>Make your next API request more insightful.</h2>
            <p>Build a request, follow its trace, and explore the results.</p>
          </div>
          <Link className="home-primary-button" to="/builder">Open API Observer <ArrowRight size={17} /></Link>
        </section>
      </main>

      <footer className="home-footer">
        <Link className="home-brand" to="/" aria-label="API Observer home">
          <span className="home-brand-mark"><Activity size={18} strokeWidth={2.5} /></span>
          <span>API<span className="brand-accent">Observer</span></span>
        </Link>
        <span>One workspace for API testing and observability.</span>
        <Link to="/dashboard">Open workspace <ArrowRight size={14} /></Link>
      </footer>
      <div className="home-security-note"><LockKeyhole size={13} /> Built with request validation and trace context propagation.</div>
    </div>
  );
}
