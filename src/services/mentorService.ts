/** In demo mode this returns static educational answers; the Express contract is not wired. */
import type { ChatMessage, MentorEngineVersion } from '@/types/app'
import { createId } from '@/utils/cn'
import { request, USE_MOCK_API } from './apiClient'

export const MENTOR_STATUS = USE_MOCK_API ? 'demo' : 'rule-based'

export interface MentorService {
  ask(history: ChatMessage[], allowExternalAi?: boolean): Promise<ChatMessage>
}

export const SUGGESTED_QUESTIONS = [
  'How can I understand my monthly spending?',
  'What is an emergency fund?',
  'How can I build a saving habit?',
  'Explain the difference between needs and wants.',
  'Help me understand my spending categories.',
] as const

interface Topic {
  keywords: string[]
  answer: string
}

const TOPICS: Topic[] = [
  {
    keywords: ['emergency', 'rainy', 'safety net'],
    answer: `An **emergency fund** is money set aside for unexpected, necessary costs — a car repair, a medical bill, or a gap between jobs.

A few ideas that are commonly used:
- A suitable target depends on your regular costs, responsibilities, income stability and other support. There is no single amount that fits everyone.
- Keep it somewhere easy to reach and separate from everyday spending, so it is not used by accident.
- Build it gradually. Even a small automatic transfer each payday adds up over time.

In FinWise, you could create a Savings Goal called “Emergency fund” and the app will show how much per month would reach your target by a chosen date.`,
  },
  {
    keywords: ['needs', 'wants', 'difference', 'essential'],
    answer: `**Needs** are costs you must cover to live and work: housing, basic groceries, utilities, essential transport, and minimum debt payments.

**Wants** improve your life but are optional: dining out, entertainment, new gadgets, or upgrades beyond the basics.

Things to keep in mind:
- The line is personal. A car can be a need in one city and a want in another.
- Wants are not bad — they are often what makes a budget sustainable.
- Some people use a starting framework such as **50/30/20** (needs / wants / saving) and adjust it to their situation.

Try labelling a month of your transactions as need or want. It often makes patterns much clearer.`,
  },
  {
    keywords: ['habit', 'saving', 'save more', 'start saving'],
    answer: `Saving habits usually stick when they are **automatic, small and visible**.

- **Pay yourself first:** schedule a transfer to savings right after payday, before spending begins.
- **Start small:** a modest amount you can keep up beats a large amount you abandon.
- **Give the money a job:** a named goal (“Goa holiday”) is more motivating than a generic account.
- **Review monthly:** a quick 10-minute check-in helps you notice progress and adjust.

On the Savings Goals page, the “monthly needed” figure shows exactly how the target, date and amount saved relate to each other.`,
  },
  {
    keywords: ['categor'],
    answer: `Spending categories group similar transactions so you can see **where your money goes** at a glance.

How to read them:
- **Fixed costs** (housing, utilities, subscriptions) change little month to month.
- **Flexible costs** (groceries, dining, shopping, entertainment) vary and are where most day-to-day choices happen.
- Look at **share of total** as well as the amount — a category can look small until you compare it with the rest.

The Spending Insights page compares each category with the previous month and explains how every number is calculated.`,
  },
  {
    keywords: ['monthly spending', 'understand my', 'track', 'where my money'],
    answer: `A simple way to understand monthly spending is to answer three questions:

- **How much came in?** Your total income for the month.
- **How much went out?** Your total expenses.
- **What is left?** Income minus expenses — your *net cash flow*.

Then look one level deeper: which categories are largest, and which changed the most since last month? The Overview dashboard shows exactly these figures, and each card explains how it is calculated.

A helpful habit is a short monthly review where you note one thing that went well and one thing you would like to adjust.`,
  },
  {
    keywords: ['budget'],
    answer: `A **budget** is a plan for how you intend to use your money in a given period — not a restriction or a judgement.

- Start from your actual spending over the last few months, then set limits that feel realistic.
- Leave room for flexible categories; an overly strict plan is hard to follow.
- Going over a limit is useful information. It may mean the plan needs adjusting, not that something went wrong.

You can create and edit budgets per category on the Budgets page.`,
  },
  {
    keywords: ['invest', 'stock', 'crypto', 'buy', 'should i'],
    answer: `I can explain general concepts, but I am not able to give **personalised investment recommendations** or tell you what to buy or sell.

Some neutral background that may help:
- Investing involves risk, and the value of investments can go down as well as up.
- Many people build an emergency fund before investing so they are not forced to sell at a bad time.
- Diversification, time horizon and fees are common topics to learn about.

For decisions about your own situation, consider speaking with a qualified, regulated financial adviser.`,
  },
]

const FALLBACK = `That is a great question to explore. I am a prototype mentor focused on **financial education**, so I can explain concepts like budgeting, saving habits, emergency funds, needs vs wants, and how to read spending categories.

Try asking about one of those topics, or pick a suggested question. For personal decisions, a qualified financial adviser can look at your full situation.`

function answerFor(question: string) {
  const q = question.toLowerCase()
  return TOPICS.find((t) => t.keywords.some((k) => q.includes(k)))?.answer ?? FALLBACK
}

export const mentorService: MentorService = {
  async ask(history: ChatMessage[], allowExternalAi = false): Promise<ChatMessage> {
    if (!USE_MOCK_API) {
      const result = await request<{ message: ChatMessage; engineVersion: MentorEngineVersion; purpose: string }>(
        'mentor/chat',
        {
          method: 'POST',
          body: JSON.stringify({
            allowExternalAi,
            messages: history.slice(-10).map(
              ({ role, content }) => ({ role, content }),
            ),
          }),
        },
      )

      if (
        result.purpose !== 'FINANCIAL_EDUCATION' ||
        !['mentor-rules-v1', 'mentor-openrouter-v1'].includes(result.engineVersion) ||
        (!allowExternalAi && result.engineVersion === 'mentor-openrouter-v1') ||
        result.message?.role !== 'assistant' ||
        typeof result.message.content !== 'string' ||
        !result.message.content.trim() ||
        result.message.content.length > 1200
      ) {
        throw new Error('Invalid Money Mentor response.')
      }

      return {
        ...result.message,
        engineVersion: result.engineVersion,
      }
    }
    const last = history[history.length - 1]
    await new Promise((r) => setTimeout(r, 900 + Math.random() * 700))
    return {
      id: createId('msg'),
      role: 'assistant',
      content: answerFor(last?.content ?? ''),
      createdAt: new Date().toISOString(),
    }
  },
}
