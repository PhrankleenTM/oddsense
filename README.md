 <div align="center">

  <h1>Oddsense</h1>
  <h3>Football Analytics &amp; Betting Intelligence</h3>

  <p>
    An independent football prediction and betting intelligence platform
    built around statistical modelling, probability analysis and rigorous validation.
  </p>

  <p>
    <a href="https://github.com/PhrankleenTM/oddsense">GitHub Repository</a>
  </p>

</div>

<hr>

<h2>About Oddsense</h2>

<p>
  Oddsense is a football analytics and betting intelligence platform designed
  to evaluate match probabilities, analyse betting opportunities, and provide
  data-driven insights into football markets.
</p>

<p>
  Rather than relying solely on bookmaker odds, Oddsense combines independent
  statistical modelling, probability analysis, market comparisons and
  historical performance evaluation.
</p>

<blockquote>
  <strong>Our mission:</strong> Build an independent statistical model that
  does not simply imitate bookmaker predictions, but can demonstrate
  measurable predictive value through rigorous, out-of-sample testing.
</blockquote>

<hr>

<h2>Core Features</h2>

<h3>1. Independent Prediction Engine</h3>

<ul>
  <li>Dixon-Coles football modelling.</li>
  <li>Poisson-based scoreline probability distributions.</li>
  <li>Team attack and defence ratings.</li>
  <li>Home advantage adjustments.</li>
  <li>Time-weighted historical performance.</li>
  <li>1X2 outcome probability estimation.</li>
</ul>

<h3>2. Betting Market Analysis</h3>

<ul>
  <li>Bookmaker odds analysis.</li>
  <li>Implied probability conversion and de-vigging.</li>
  <li>Model-versus-market probability comparison.</li>
  <li>Fair odds calculations.</li>
  <li>Expected value analysis.</li>
</ul>

<h3>3. Betting Slip Analysis</h3>

<ul>
  <li>Individual selection analysis.</li>
  <li>Combined betting slip evaluation.</li>
  <li>Probability-based selection assessment.</li>
  <li>Settlement-aware calculations.</li>
</ul>

<h3>4. Settlement Engine</h3>

<p>
  Oddsense supports five mutually exclusive settlement outcomes:
</p>

<table>
  <thead>
    <tr>
      <th>Outcome</th>
      <th>Description</th>
    </tr>
  </thead>
  <tbody>
    <tr><td><strong>Win</strong></td><td>Full winning settlement</td></tr>
    <tr><td><strong>Half Win</strong></td><td>Half stake wins, half pushes</td></tr>
    <tr><td><strong>Push</strong></td><td>Stake returned</td></tr>
    <tr><td><strong>Half Loss</strong></td><td>Half stake loses, half pushes</td></tr>
    <tr><td><strong>Loss</strong></td><td>Full losing settlement</td></tr>
  </tbody>
</table>

<h3>5. Model Performance Evaluation</h3>

<p>
  Oddsense includes a walk-forward backtesting framework designed to evaluate
  independent model predictions against bookmaker-implied probabilities.
</p>

<ul>
  <li>Brier Score</li>
  <li>Log Loss</li>
  <li>Ranked Probability Score (RPS)</li>
  <li>Expected Calibration Error (ECE)</li>
  <li>Equal-frequency calibration analysis</li>
</ul>

<hr>

<h2>Technology Stack</h2>

<table>
  <thead>
    <tr>
      <th>Component</th>
      <th>Technology</th>
    </tr>
  </thead>
  <tbody>
    <tr><td>Frontend</td><td>Next.js 15, React 19</td></tr>
    <tr><td>Language</td><td>TypeScript</td></tr>
    <tr><td>Styling</td><td>Tailwind CSS 4</td></tr>
    <tr><td>Backend</td><td>Next.js</td></tr>
    <tr><td>Database</td><td>PostgreSQL</td></tr>
    <tr><td>ORM</td><td>Drizzle ORM</td></tr>
    <tr><td>Authentication</td><td>Better Auth</td></tr>
    <tr><td>Package Manager</td><td>pnpm</td></tr>
    <tr><td>Prediction Engine</td><td>Dixon-Coles / Poisson</td></tr>
  </tbody>
</table>

<hr>

<h2>Project Architecture</h2>

<pre>
oddsense/
├── apps/
│   └── web/
│       ├── app/
│       │   ├── api/
│       │   ├── app/
│       │   └── track-record/
│       └── lib/
│
├── packages/
│   ├── bookmakers/
│   ├── db/
│   ├── engine/
│   │   ├── scripts/
│   │   └── src/
│   ├── football-data/
│   └── shared/
│
└── package.json
</pre>

<hr>

<h2>Getting Started</h2>

<h3>Prerequisites</h3>

<ul>
  <li>Node.js 20 or later</li>
  <li>pnpm 10</li>
  <li>PostgreSQL database</li>
  <li>Git</li>
</ul>

<h3>Installation</h3>

<p><strong>1. Clone the repository</strong></p>

<pre><code>git clone https://github.com/PhrankleenTM/oddsense.git
cd oddsense</code></pre>

<p><strong>2. Install dependencies</strong></p>

<pre><code>pnpm install</code></pre>

<p><strong>3. Configure environment variables</strong></p>

<p>
  Create a local <code>.env.local</code> file using the environment variables
  required by the application. Configure your database connection and other
  required service credentials. Never commit credentials or secret
  environment files.
</p>

<p><strong>4. Run database migrations</strong></p>

<pre><code>pnpm --filter @oddsense/db exec drizzle-kit migrate</code></pre>

<p><strong>5. Start the development server</strong></p>

<pre><code>pnpm dev</code></pre>

<hr>

<h2>Available Commands</h2>

<table>
  <thead>
    <tr>
      <th>Command</th>
      <th>Description</th>
    </tr>
  </thead>
  <tbody>
    <tr><td><code>pnpm dev</code></td><td>Start development server</td></tr>
    <tr><td><code>pnpm build</code></td><td>Build the web application</td></tr>
    <tr><td><code>pnpm start</code></td><td>Start production server</td></tr>
    <tr><td><code>pnpm lint</code></td><td>Run linting</td></tr>
    <tr><td><code>pnpm typecheck</code></td><td>Run TypeScript checks</td></tr>
    <tr><td><code>pnpm test</code></td><td>Run project tests</td></tr>
    <tr><td><code>pnpm backtest</code></td><td>Run football model backtesting</td></tr>
  </tbody>
</table>

<hr>

<h2>Model Philosophy</h2>

<h3>Calibration is not predictive superiority.</h3>

<p>
  A model can produce well-calibrated probabilities without outperforming
  the market. Oddsense therefore evaluates independent predictions against
  bookmaker-implied probabilities using historical, out-of-sample testing.
</p>

<p>
  The objective is to establish measurable improvements in predictive
  performance and betting decision quality, rather than simply produce
  attractive probabilities or impressive-looking statistics.
</p>

<hr>

<h2>Development Status</h2>

<p><strong>Active Development</strong></p>

<p>
  Oddsense is an evolving project. Its prediction engine, data pipeline,
  betting analysis and evaluation framework are undergoing continuous
  development and validation.
</p>

<p>
  Model performance is not assumed. It must be demonstrated through
  rigorous testing.
</p>

<hr>

<h2>Disclaimer</h2>

<p>
  Oddsense is an analytical tool, not a guarantee of betting success.
  Football outcomes are uncertain, statistical models have limitations,
  and historical performance does not guarantee future results.
  Users should make their own informed decisions and gamble responsibly.
</p>

<hr>

<div align="center">

  <h3>Oddsense</h3>
  <p><strong>Independent Modelling. Statistical Validation. Football Intelligence.</strong></p>
  <p>
    <a href="https://github.com/PhrankleenTM/oddsense">
      Explore the repository on GitHub
    </a>
  </p>

</div>
