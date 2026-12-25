import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  ChartNoAxesCombined,
  CircleHelp,
  GraduationCap,
  Landmark,
  Lightbulb,
  LockKeyhole,
  PiggyBank,
  ShieldCheck,
  Sparkles,
  Target,
  Wallet,
} from 'lucide-react'
import { Link } from 'react-router'
import { ButtonLink } from '@/components/common/Button'
import { Card } from '@/components/common/Card'
import { DashboardPreview } from './DashboardPreview'

const FEATURES = [
  { icon: ChartNoAxesCombined, title: 'Smart Financial Dashboard', body: 'See income, spending, goals and cash flow together in one understandable overview.' },
  { icon: Wallet, title: 'Income and Expense Tracking', body: 'Record money coming in and going out, and browse transactions in one place.' },
  { icon: Target, title: 'Budget Management', body: 'Create category budgets and compare your plan with recorded spending.' },
  { icon: PiggyBank, title: 'Savings Goals', body: 'Set a goal, follow your progress and see the pace needed for a target date.' },
  { icon: Sparkles, title: 'AI Money Mentor', body: 'Explore general money topics through an educational conversation experience.' },
  { icon: ChartNoAxesCombined, title: 'Spending Insights', body: 'Review clear patterns and see how each observation is calculated.' },
  { icon: GraduationCap, title: 'Financial Education Learning Hub', body: 'Learn personal finance with beginner lessons, practical examples and quizzes.', featured: true },
]

const TOPICS = [
  { icon: Wallet, label: 'Personal Finance Fundamentals' },
  { icon: PiggyBank, label: 'Budgeting and Saving' },
  { icon: Landmark, label: 'Banking and Credit' },
  { icon: ChartNoAxesCombined, label: 'Investment Fundamentals' },
  { icon: ShieldCheck, label: 'Financial Safety' },
  { icon: BookOpen, label: 'Tax Awareness' },
]

const PRINCIPLES = [
  { icon: LockKeyhole, title: 'Privacy-minded by design', body: 'Never enter bank passwords, OTPs, UPI PINs or card PINs into FinWise AI.' },
  { icon: ChartNoAxesCombined, title: 'Understand the numbers', body: 'Financial calculations and observations should be clear enough to review.' },
  { icon: CircleHelp, title: 'Education, not a promise', body: 'AI explanations are general learning support, not guaranteed financial advice.' },
  { icon: ShieldCheck, title: 'Clear about the prototype', body: 'Sample data and unfinished services are identified rather than presented as real functionality.' },
]

function SectionHeading({ eyebrow, title, description, id }: { eyebrow: string; title: string; description: string; id?: string }) {
  return (
    <div data-reveal className="mx-auto mb-9 flex max-w-3xl flex-col items-center gap-3 text-center">
      <p className="text-xs font-extrabold tracking-[0.16em] text-primary-strong uppercase">{eyebrow}</p>
      <h2 id={id} className="text-2xl font-extrabold tracking-tight text-balance md:text-3xl">{title}</h2>
      <p className="text-sm leading-relaxed text-muted-foreground text-pretty md:text-base">{description}</p>
    </div>
  )
}

export function ProblemSection() {
  const problems = [
    'It can be hard to see where money goes during a busy month.',
    'Keeping track of income, bills and flexible costs takes effort.',
    'Saving consistently is challenging when costs and priorities change.',
    'Financial terms can feel unfamiliar when you are just getting started.',
    'People need clear information before weighing a financial choice.',
  ]
  return (
    <section className="px-4 py-16 md:px-6 md:py-20" aria-labelledby="problem-heading">
      <div className="mx-auto max-w-7xl">
        <SectionHeading id="problem-heading" eyebrow="A clearer starting point" title="Managing Money Shouldn't Feel Complicated." description="Everyday money decisions can feel easier when the information is organized and explained in plain language." />
        <div data-reveal-stagger className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {problems.map((problem, index) => (
            <Card key={problem} className="landing-hover-card gap-3 p-5">
              <span className="flex size-9 items-center justify-center rounded-xl bg-muted text-sm font-extrabold text-primary-strong" aria-hidden="true">0{index + 1}</span>
              <p className="text-sm font-semibold leading-relaxed">{problem}</p>
            </Card>
          ))}
        </div>
      </div>
    </section>
  )
}

export function SolutionSection() {
  const solutions = [
    'Record income and expenses in a simple list.',
    'Review understandable dashboard summaries.',
    'Create budgets and track savings goals.',
    'Explore spending patterns with transparent explanations.',
    'Ask the demo mentor about general money concepts.',
    'Learn through structured lessons and short quizzes.',
  ]
  return (
    <section className="bg-card px-4 py-16 md:px-6 md:py-20" aria-labelledby="solution-heading">
      <div data-reveal className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
        <div>
          <p className="text-xs font-extrabold tracking-[0.16em] text-primary-strong uppercase">A calmer way to learn</p>
          <h2 id="solution-heading" className="mt-3 text-2xl font-extrabold tracking-tight text-balance md:text-3xl">
            Everything You Need to Understand Your Money.
          </h2>
          <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted-foreground md:text-base">
            FinWise AI brings everyday tracking, planning and financial learning into one clear experience. Use the tools as a guide, then make choices that fit your own situation.
          </p>
        </div>
        <ul data-reveal-stagger className="grid gap-3 sm:grid-cols-2">
          {solutions.map((solution) => (
            <li key={solution} className="flex items-start gap-3 rounded-xl border border-border bg-background p-4">
              <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-primary-soft text-primary-strong">
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </span>
              <span className="text-sm font-semibold leading-relaxed">{solution}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

export function FeaturesSection() {
  return (
    <section id="features" className="scroll-mt-24 px-4 py-16 md:px-6 md:py-20" aria-labelledby="features-heading">
      <div className="mx-auto max-w-7xl">
        <SectionHeading id="features-heading" eyebrow="One connected toolkit" title="Helpful tools for everyday money decisions." description="A practical set of features to organize what you know, explore what you want to learn and plan what comes next." />
        <div data-reveal-stagger className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {FEATURES.map(({ icon: Icon, title, body, featured }) => (
            <Card key={title} className={`landing-hover-card gap-3 p-5 ${featured ? 'border-ai/30 bg-gradient-to-br from-card to-ai-soft/70 xl:col-span-2' : ''}`}>
              <span className={`flex size-10 items-center justify-center rounded-xl ${featured ? 'bg-ai-soft text-ai-foreground' : 'bg-primary-soft text-primary-strong'}`} aria-hidden="true">
                <Icon className="size-5" />
              </span>
              <h3 className="font-extrabold leading-snug">{title}</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">{body}</p>
              {featured && (
                <Link to="/education" className="landing-action mt-1 inline-flex w-fit items-center gap-1 text-sm font-bold text-ai-foreground hover:underline">
                  Explore the learning hub <ArrowUpRight className="size-4" aria-hidden="true" />
                </Link>
              )}
            </Card>
          ))}
        </div>
      </div>
    </section>
  )
}

export function HowItWorksSection() {
  const steps = [
    { title: 'Create Your Account', body: 'Set up a profile when account services are connected. This prototype does not create accounts yet.' },
    { title: 'Understand Your Money', body: 'Explore the sample dashboard and record income and expenses in the demo.' },
    { title: 'Plan Your Financial Goals', body: 'Try category budgets and savings goals to see how planning tools work.' },
    { title: 'Learn and Improve', body: 'Use educational lessons and the demo mentor to explore personal finance concepts.' },
  ]
  return (
    <section id="how-it-works" className="scroll-mt-24 bg-card px-4 py-16 md:px-6 md:py-20" aria-labelledby="how-heading">
      <div className="mx-auto max-w-7xl">
        <SectionHeading id="how-heading" eyebrow="A simple journey" title="Start with what you know. Learn the rest step by step." description="FinWise AI brings small, understandable actions together without promising a particular financial outcome." />
        <ol data-reveal-stagger className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {steps.map((step, index) => (
            <li key={step.title} className="landing-hover-card relative flex flex-col gap-3 rounded-xl border border-border bg-background p-5">
              <span className="flex size-10 items-center justify-center rounded-xl bg-inverse text-lg font-extrabold text-inverse-foreground">{index + 1}</span>
              <h3 className="font-extrabold">{step.title}</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">{step.body}</p>
              {index < steps.length - 1 && <ArrowRight className="absolute top-8 right-4 hidden size-4 text-primary-strong xl:block" aria-hidden="true" />}
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

export function EducationPreviewSection() {
  return (
    <section id="education-preview" className="scroll-mt-24 px-4 py-16 md:px-6 md:py-20" aria-labelledby="education-preview-heading">
      <div data-reveal className="mx-auto grid max-w-7xl gap-8 rounded-3xl border border-ai/20 bg-gradient-to-br from-card via-card to-ai-soft/60 p-6 md:p-9 lg:grid-cols-[1fr_1.1fr] lg:items-center">
        <div>
          <span className="flex size-11 items-center justify-center rounded-xl bg-ai-soft text-ai-foreground"><GraduationCap className="size-5" aria-hidden="true" /></span>
          <p className="mt-5 text-xs font-extrabold tracking-[0.16em] text-ai-foreground uppercase">Learning for real life</p>
          <h2 id="education-preview-heading" className="mt-2 text-2xl font-extrabold tracking-tight md:text-3xl">Financial Knowledge for Everyone.</h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground md:text-base">
            Build confidence with short lessons, everyday Indian examples and knowledge checks. Start with the basics and learn at your own pace.
          </p>
          <ButtonLink to="/education" className="landing-action mt-5">
            Explore Financial Education <ArrowRight aria-hidden="true" />
          </ButtonLink>
        </div>
        <ul data-reveal-stagger className="grid gap-2 sm:grid-cols-2">
          {TOPICS.map(({ icon: Icon, label }) => (
            <li key={label} className="landing-hover-card flex items-center gap-3 rounded-xl border border-border bg-card/80 p-3 text-sm font-bold">
              <span className="flex size-9 items-center justify-center rounded-lg bg-primary-soft text-primary-strong"><Icon className="size-4" aria-hidden="true" /></span>
              {label}
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

export function MentorSection() {
  return (
    <section className="bg-inverse px-4 py-16 text-inverse-foreground md:px-6 md:py-20" aria-labelledby="mentor-heading">
      <div data-reveal className="mx-auto grid max-w-7xl gap-9 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
        <div>
          <p className="text-xs font-extrabold tracking-[0.16em] text-primary uppercase">A patient place to ask</p>
          <h2 id="mentor-heading" className="mt-3 text-2xl font-extrabold tracking-tight text-balance md:text-3xl">Money questions deserve clear answers.</h2>
          <p className="mt-4 max-w-xl text-sm leading-relaxed text-inverse-foreground/75 md:text-base">
            The AI Money Mentor experience is designed for general financial education. This conversation is a demonstration; it does not represent a live AI connection or personalized advice.
          </p>
          <ButtonLink to="/mentor" variant="secondary" className="landing-action mt-5 border-inverse-muted/40 bg-transparent text-inverse-foreground hover:bg-inverse-foreground/10">
            Explore the demo mentor <ArrowRight aria-hidden="true" />
          </ButtonLink>
        </div>
        <Card className="landing-hover-card gap-3 border-inverse-muted/30 bg-card p-5 text-card-foreground shadow-2xl md:p-6">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2"><Sparkles className="size-4 text-ai" aria-hidden="true" /><p className="text-sm font-extrabold">AI Money Mentor</p></div>
            <span className="rounded-full bg-ai-soft px-2.5 py-1 text-[10px] font-bold text-ai-foreground">DEMONSTRATION</span>
          </div>
          <div className="ml-auto max-w-[85%] rounded-2xl rounded-tr-md bg-inverse px-4 py-3 text-sm text-inverse-foreground">
            How can I start saving money?
          </div>
          <div className="max-w-[90%] rounded-2xl rounded-tl-md border border-border bg-background px-4 py-3 text-sm leading-relaxed">
            Start by understanding your monthly income and expenses. Then choose a realistic savings target and build the habit gradually.
          </div>
          <p className="text-xs text-muted-foreground">Illustrative sample conversation. General education only.</p>
        </Card>
      </div>
    </section>
  )
}

export function ProductPreviewSection() {
  return (
    <section className="px-4 py-16 md:px-6 md:py-20" aria-labelledby="product-preview-heading">
      <div data-reveal className="mx-auto grid max-w-7xl gap-9 lg:grid-cols-[0.8fr_1.2fr] lg:items-center">
        <div>
          <p className="text-xs font-extrabold tracking-[0.16em] text-primary-strong uppercase">A clear view, at a glance</p>
          <h2 id="product-preview-heading" className="mt-3 text-2xl font-extrabold tracking-tight text-balance md:text-3xl">See how the pieces fit together.</h2>
          <p className="mt-4 text-sm leading-relaxed text-muted-foreground md:text-base">
            The dashboard brings sample income and expense summaries, a savings goal, spending trends and recent activity into one place.
          </p>
          <p className="mt-3 text-xs leading-relaxed text-muted-foreground">Every value in this preview is illustrative and does not describe a real customer or financial result.</p>
        </div>
        <DashboardPreview />
      </div>
    </section>
  )
}

export function TrustSection() {
  return (
    <section id="privacy" className="scroll-mt-24 bg-card px-4 py-16 md:px-6 md:py-20" aria-labelledby="trust-heading">
      <div className="mx-auto max-w-7xl">
        <SectionHeading id="trust-heading" eyebrow="Trust through clarity" title="Your information and decisions deserve care." description="We are building this product around understandable tools, privacy-minded choices and honest limits." />
        <div data-reveal-stagger className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {PRINCIPLES.map(({ icon: Icon, title, body }) => (
            <Card key={title} className="landing-hover-card gap-3 p-5">
              <span className="flex size-10 items-center justify-center rounded-xl bg-primary-soft text-primary-strong"><Icon className="size-5" aria-hidden="true" /></span>
              <h3 className="font-extrabold">{title}</h3>
              <p className="text-sm leading-relaxed text-muted-foreground">{body}</p>
            </Card>
          ))}
        </div>
        <p className="mt-5 text-center text-xs leading-relaxed text-muted-foreground">
          The current prototype uses illustrative finance data. Do not enter bank credentials, OTPs, UPI PINs or card PINs.
        </p>
      </div>
    </section>
  )
}

export function EarlyProductSection() {
  return (
    <section className="px-4 py-16 md:px-6 md:py-20" aria-labelledby="early-product-heading">
      <div data-reveal className="mx-auto max-w-5xl rounded-3xl border border-primary/20 bg-primary-soft/40 p-6 md:p-9">
        <div className="mx-auto max-w-3xl text-center">
          <span className="mx-auto flex size-11 items-center justify-center rounded-xl bg-card text-primary-strong"><Lightbulb className="size-5" aria-hidden="true" /></span>
          <p className="mt-4 text-xs font-extrabold tracking-[0.16em] text-primary-strong uppercase">Early-stage product</p>
          <h2 id="early-product-heading" className="mt-2 text-2xl font-extrabold tracking-tight md:text-3xl">Built Around Real Financial Challenges</h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground md:text-base">
            We are shaping FinWise AI to make everyday money management and financial learning more understandable. Genuine user feedback can be added here as it becomes available; we do not publish invented reviews or ratings.
          </p>
        </div>
        <ul data-reveal-stagger className="mt-6 grid gap-3 sm:grid-cols-3">
          {[
            { title: 'Clarity first', body: 'Explain what a number means and how it was calculated.' },
            { title: 'Useful habits', body: 'Support small, practical steps that fit real life.' },
            { title: 'Accessible learning', body: 'Make financial concepts approachable for beginners.' },
          ].map((item) => (
            <li key={item.title} className="landing-hover-card rounded-xl border border-border bg-card p-4">
              <h3 className="font-extrabold">{item.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{item.body}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

export function AboutSection() {
  return (
    <section id="about-us" className="scroll-mt-24 bg-card px-4 py-16 md:px-6 md:py-20" aria-labelledby="about-heading">
      <div data-reveal className="mx-auto grid max-w-7xl gap-8 lg:grid-cols-2 lg:items-center">
        <div>
          <p className="text-xs font-extrabold tracking-[0.16em] text-primary-strong uppercase">About FinWise AI</p>
          <h2 id="about-heading" className="mt-3 text-2xl font-extrabold tracking-tight md:text-3xl">Better understanding can start with one small question.</h2>
        </div>
        <div className="flex flex-col gap-3 text-sm leading-relaxed text-muted-foreground md:text-base">
          <p>FinWise AI is being developed to make personal finance management and financial education easier to understand and more accessible.</p>
          <p>Our focus is financial awareness, better money habits, approachable learning and tools that explain themselves. We are still building; this site does not claim a customer base, regulatory approval or completed security certification.</p>
        </div>
      </div>
    </section>
  )
}

export function FinalCtaSection() {
  return (
    <section className="px-4 py-16 md:px-6 md:py-20" aria-labelledby="final-cta-heading">
      <div data-reveal className="mx-auto flex max-w-5xl flex-col items-center gap-4 rounded-3xl bg-inverse px-6 py-10 text-center text-inverse-foreground md:px-10 md:py-14">
        <h2 id="final-cta-heading" className="max-w-3xl text-2xl font-extrabold tracking-tight text-balance md:text-3xl">Your Journey Toward Better Financial Understanding Starts Here.</h2>
        <p className="max-w-2xl text-sm leading-relaxed text-inverse-foreground/75 md:text-base">Start understanding your money, building saving habits and learning personal finance.</p>
        <ButtonLink to="/login?mode=register" className="landing-action mt-2">
          Get Started with FinWise AI <ArrowRight aria-hidden="true" />
        </ButtonLink>
      </div>
    </section>
  )
}
