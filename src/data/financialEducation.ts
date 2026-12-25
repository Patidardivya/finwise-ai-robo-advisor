import type { EducationCategory, EducationLesson, EducationCategoryId } from '@/types/education'

export const EDUCATION_CATEGORIES: EducationCategory[] = [
  {
    id: 'fundamentals',
    title: 'Personal Finance Fundamentals',
    description: 'Learn the everyday building blocks: money coming in, money going out and planning ahead.',
  },
  {
    id: 'saving-planning',
    title: 'Saving and Financial Planning',
    description: 'Build steady saving habits and make realistic plans for future needs and goals.',
  },
  {
    id: 'banking-credit',
    title: 'Banking and Credit',
    description: 'Understand common bank services, borrowing and the habits behind creditworthiness.',
  },
  {
    id: 'investment-fundamentals',
    title: 'Investment Fundamentals',
    description: 'Explore basic investing concepts, risk, time and the forces that affect purchasing power.',
  },
  {
    id: 'financial-safety',
    title: 'Financial Safety',
    description: 'Recognize common warning signs and protect your money and personal information.',
  },
  {
    id: 'tax-awareness',
    title: 'Tax and Financial Awareness',
    description: 'Get familiar with tax concepts and useful records without relying on changing tax rules.',
  },
]

let questionNumber = 0

function quizQuestion(
  prompt: string,
  correct: string,
  distractors: [string, string, string],
  explanation: string,
) {
  const questionId = `question-${questionNumber + 1}`
  const correctIndex = questionNumber++ % 4
  const answers = [...distractors]
  answers.splice(correctIndex, 0, correct)
  const options = answers.map((text, index) => ({ id: `option-${index}`, text }))
  return {
    id: questionId,
    prompt,
    options,
    correctOptionId: options[correctIndex].id,
    explanation,
  }
}

function lesson(
  id: string,
  categoryId: EducationCategoryId,
  title: string,
  difficulty: EducationLesson['difficulty'],
  readingMinutes: number,
  introduction: string,
  objectives: string[],
  sections: EducationLesson['sections'],
  practicalExample: string,
  takeaways: string[],
  quiz: EducationLesson['quiz'],
): EducationLesson {
  return { id, categoryId, title, difficulty, readingMinutes, introduction, objectives, sections, practicalExample, takeaways, quiz }
}

export const EDUCATION_LESSONS: EducationLesson[] = [
  lesson(
    'personal-finance',
    'fundamentals',
    'What is Personal Finance?',
    'Beginner',
    5,
    'Personal finance is how a person earns, spends, saves, borrows and plans with money. It is not about being rich or getting every decision perfect. It is about understanding your choices so money can support the things that matter to you.',
    [
      'Name the main parts of personal finance.',
      'Explain why a simple plan can help.',
      'Apply the ideas to a student’s monthly pocket money.',
    ],
    [
      {
        heading: 'Four useful building blocks',
        body: 'Income is money you receive, such as a salary, stipend or pocket money. Expenses are payments you make, such as travel, food or phone recharge. Savings are money kept for later rather than spent now. Investments are assets bought with the aim of growing value over time; their value can also fall.',
      },
      {
        heading: 'Why make a plan?',
        body: 'A plan helps you see whether regular expenses fit within the money available, prepare for costs that do not happen every month and make progress toward goals. It can be a short written list rather than a complicated spreadsheet. Review it when your circumstances change.',
      },
      {
        heading: 'Keep it personal',
        body: 'Two people with the same income may have different responsibilities, priorities and costs. A useful plan starts with your real situation. It should leave room for needs, choices and unexpected events instead of making you feel that every unplanned purchase is a failure.',
      },
    ],
    'Suppose a college student receives ₹8,000 each month. They note ₹2,500 for travel and meals, ₹1,000 for phone and study costs, ₹1,500 for social activities and ₹1,000 for savings. The remaining ₹2,000 is a flexible buffer. If travel costs rise, they can adjust the plan rather than guessing where the money went.',
    [
      'Personal finance covers income, expenses, saving, borrowing and investing.',
      'A simple plan makes trade-offs and upcoming costs easier to see.',
      'Good choices depend on personal circumstances; there is no single perfect budget.',
    ],
    [
      quizQuestion('Which statement best describes personal finance?', 'How a person manages money and plans for needs and goals', ['A method for picking only high-return investments', 'A rule that everyone must spend the same way', 'A record of income with no expenses'], 'Personal finance includes day-to-day money decisions as well as future planning.'),
      quizQuestion('Which is an example of income for a student?', 'A stipend received for an internship', ['A bus pass purchased for college', 'A phone recharge payment', 'A meal bought with pocket money'], 'Income is money received; the other examples are expenses.'),
      quizQuestion('Why can a simple money plan be useful?', 'It helps compare available money with costs and goals', ['It guarantees that unexpected costs will not occur', 'It ensures investments always grow', 'It removes the need to review spending'], 'Planning can improve awareness, but it cannot prevent every surprise or guarantee results.'),
    ],
  ),
  lesson(
    'income-and-expenses',
    'fundamentals',
    'Understanding Income and Expenses',
    'Beginner',
    4,
    'Knowing what comes in and what goes out is the starting point for making a workable money plan. A clear record helps distinguish regular income from one-off receipts and recurring bills from flexible spending.',
    ['Identify common income and expense types.', 'Separate recurring costs from occasional costs.', 'Calculate what remains after expenses.'],
    [
      { heading: 'Track money in', body: 'Income may include salary, freelance payments, a stipend, interest or family support. Note when it arrives and whether the amount is dependable. Do not treat a possible bonus or uncertain payment as money already available.' },
      { heading: 'Track money out', body: 'Expenses include essentials such as rent, food and transport, along with optional purchases. Some are recurring, like a monthly phone plan; others are occasional, like replacing a study device. Occasional costs still belong in a realistic plan.' },
      { heading: 'Find the difference', body: 'For a chosen period, subtract total expenses from total income. The result is a simple cash-flow view, not a measure of a person’s worth. A negative month is a signal to understand the timing or costs, not a reason to hide the numbers.' },
    ],
    'A fresher receives ₹28,000 salary and ₹2,000 reimbursement in a month. If the reimbursement is specifically for a work expense, they should record both the receipt and matching cost rather than treating the entire ₹30,000 as freely spendable.',
    ['Record money received and money paid separately.', 'Include irregular costs when planning.', 'Cash flow is a useful snapshot, not a judgement.'],
    [
      quizQuestion('Which is usually an expense?', 'A monthly metro pass', ['A salary payment', 'A stipend received', 'A refund received'], 'A metro pass is money paid out for transport.'),
      quizQuestion('Why should irregular costs be included in planning?', 'They can still affect the money available in a month', ['They happen on the same date every month', 'They are always optional', 'They do not affect cash flow'], 'Occasional costs can be significant even when they are not monthly.'),
      quizQuestion('What does income minus expenses show for a period?', 'A basic cash-flow difference', ['A guaranteed investment return', 'A credit score', 'A tax rate'], 'It shows whether recorded income exceeded recorded expenses for that period.'),
    ],
  ),
  lesson(
    'needs-vs-wants',
    'fundamentals',
    'Needs vs Wants',
    'Beginner',
    5,
    'A need is an expense that supports health, safety or an important responsibility. A want is something that may add comfort or enjoyment but can often be delayed or changed. The distinction depends on the person and situation; it is a tool for choosing priorities, not for judging people.',
    ['Tell needs and wants apart in context.', 'Prioritize essential costs before optional spending.', 'Practice classifying expenses without treating every case as identical.'],
    [
      { heading: 'Start with the purpose', body: 'Rent, basic groceries, necessary medicine and a way to reach work or college are often needs. A premium upgrade, another streaming subscription or a café visit may be wants. A phone can be necessary for work, while a more expensive model may be a preference.' },
      { heading: 'Prioritize, then choose', body: 'First identify obligations and costs that protect health, safety and earning or learning. Then decide how much room is available for wants. A want is not automatically wasteful: planned enjoyment can make a budget more realistic.' },
      { heading: 'Try a practical exercise', body: 'For one week, write each purchase and label it “need”, “want” or “depends”. For “depends”, write why. At the end, look for a change that feels manageable, such as planning snacks before class or comparing travel options.' },
    ],
    'A student needs transport to an exam centre. A bus ticket may be the practical need; taking a cab because it is raining heavily may also be reasonable in that context. The lesson is to consider purpose and circumstances, not to apply a rigid label.',
    ['Needs support essential responsibilities; wants add choice or comfort.', 'Some expenses depend on context.', 'Use the distinction to make a plan, not to shame yourself.'],
    [
      quizQuestion('What is a helpful first question when classifying a purchase?', 'What purpose does it serve in my situation?', ['Is it the most expensive option?', 'Would everyone else buy it?', 'Can I label every purchase a want?'], 'Purpose and personal circumstances help make the distinction useful.'),
      quizQuestion('Which approach is generally sensible when planning?', 'Cover essential obligations before deciding on optional spending', ['Never spend on wants', 'Treat every want as an emergency', 'Ignore expenses that happen irregularly'], 'Prioritizing essentials leaves clearer room for optional choices.'),
      quizQuestion('How should an expense that depends on circumstances be treated?', 'Consider the person’s context and explain the choice', ['Always classify it as a want', 'Always classify it as a need', 'Do not record it'], 'Some costs can reasonably be needs in one situation and wants in another.'),
    ],
  ),
  lesson(
    'monthly-budget',
    'fundamentals',
    'How to Create a Monthly Budget',
    'Beginner',
    6,
    'A budget is a plan for assigning expected income to expenses, saving and goals. It helps you make choices before the month gets busy. A budget is a flexible guide: update it when income, prices or responsibilities change.',
    ['List income and planned costs.', 'Use the 50/30/20 guideline as an optional starting point.', 'Adjust a sample plan to fit real circumstances.'],
    [
      { heading: 'Build a first draft', body: 'Estimate take-home income for the month. List essential and recurring costs first, then flexible spending, planned savings and irregular costs. Compare the total with income. If planned outgoings exceed income, revisit the amounts and timing rather than assuming a shortfall will resolve itself.' },
      { heading: 'A flexible 50/30/20 guideline', body: 'One commonly discussed starting guideline divides take-home income into about 50% for needs, 30% for wants and 20% for savings and debt repayment. It is not a compulsory rule, a promise or a fit for everyone. Housing costs, family responsibilities, debt and local prices may call for different proportions.' },
      { heading: 'Review and adjust', body: 'Track actual spending for a month and compare it with the plan. Choose one adjustment at a time. If an essential cost takes more than the guideline suggests, do not ignore that cost; set a realistic plan based on what you can control.' },
    ],
    'Hypothetical example: with ₹10,000 monthly income, the 50/30/20 guideline would suggest roughly ₹5,000 for needs, ₹3,000 for wants and ₹2,000 for saving or debt repayment. If a student’s essential travel and food already cost ₹6,500, they can adapt the other amounts instead of forcing the 50% target.',
    ['Plan from take-home income and real expenses.', '50/30/20 is a flexible starting point, not a rule.', 'Review actual spending and adapt when circumstances change.'],
    [
      quizQuestion('What is the main purpose of a budget?', 'To plan how available income will be used', ['To guarantee a fixed amount of savings', 'To eliminate every optional purchase', 'To predict exact expenses for the whole year'], 'A budget is a plan that can be reviewed as real costs change.'),
      quizQuestion('In the 50/30/20 guideline, what is the 20% commonly intended for?', 'Savings and debt repayment', ['Only luxury purchases', 'Only rent', 'Taxes that apply to everyone at the same rate'], 'The guideline commonly assigns the final share to saving and debt repayment.'),
      quizQuestion('If needs exceed 50% of income, what is a reasonable response?', 'Adapt the guideline to the person’s actual circumstances', ['Skip necessary medicine to match the percentage', 'Assume the guideline is mandatory', 'Stop tracking expenses'], 'The guideline is optional and should not override essential needs.'),
    ],
  ),
  lesson(
    'what-is-saving',
    'saving-planning',
    'What is Saving?',
    'Beginner',
    3,
    'Saving means setting aside some money for later instead of using it all today. It can help with upcoming costs, a buffer for surprises or a goal. Savings are usually kept somewhere accessible, but the right place depends on the purpose and the terms of the account.',
    ['Explain saving in everyday language.', 'Connect savings to a purpose and time frame.', 'Choose a small, repeatable first step.'],
    [
      { heading: 'Give savings a purpose', body: 'A purpose might be a course fee due in six months, a travel plan or money for unexpected costs. Naming the purpose makes it easier to decide how much to set aside and when the money may be needed.' },
      { heading: 'Make it repeatable', body: 'If possible, move a manageable amount after income arrives. If income changes, use an amount that can be adjusted rather than a commitment that causes missed essential payments. Saving any sustainable amount can build a habit.' },
    ],
    'A college student sets aside ₹300 from each monthly allowance for a semester book purchase. If an unexpected essential cost comes up, they can review the plan and change the amount.',
    ['Saving sets money aside for later use.', 'A clear goal and time frame make saving easier to plan.', 'Choose a sustainable amount and revisit it when needed.'],
    [
      quizQuestion('What does saving mean?', 'Keeping some money for a later need or goal', ['Spending all available income immediately', 'Buying an asset whose value can only rise', 'Borrowing money for future costs'], 'Saving is setting money aside rather than spending it now.'),
      quizQuestion('Why can a savings goal be helpful?', 'It connects an amount with a purpose and time frame', ['It guarantees the money will grow', 'It removes all unexpected expenses', 'It ensures a bank account has no conditions'], 'A goal helps make the plan understandable, though it does not guarantee returns.'),
      quizQuestion('What is a sensible starting savings habit?', 'Set aside a manageable amount that fits the budget', ['Promise to save more than income allows', 'Ignore essential bills', 'Wait until every month has no expenses'], 'A realistic habit is more sustainable than an amount that creates a shortfall.'),
    ],
  ),
  lesson(
    'emergency-fund',
    'saving-planning',
    'Building an Emergency Fund',
    'Beginner',
    5,
    'An emergency fund is money set aside for an unexpected, necessary expense or interruption in income. It can reduce the need to rely immediately on expensive borrowing, but it cannot prevent emergencies or guarantee that every cost will be covered.',
    ['Recognize expenses an emergency fund may help cover.', 'Choose a first savings milestone.', 'Understand why suitable fund sizes vary.'],
    [
      { heading: 'What counts as an emergency?', body: 'Examples can include urgent medical costs, essential repairs, a sudden trip for a family need or a gap between jobs. A planned annual fee or a sale on a desired item is usually better handled as a planned expense rather than an emergency.' },
      { heading: 'Start with a reachable step', body: 'Begin with a small milestone that feels possible, then build gradually. A regular transfer after payday can help, but the amount should not make essential bills harder to pay. If you use the fund, make a plan to replenish it when circumstances allow.' },
      { heading: 'Size depends on the household', body: 'There is no single fund size that suits everyone. Income stability, dependants, health needs, insurance, access to support and essential monthly costs all matter. General rules of thumb are only discussion starters, not personalized advice.' },
    ],
    'A worker first saves ₹5,000 as a starter buffer. When a necessary scooter repair costs ₹2,000, they use part of it and later rebuild the balance in small amounts. Someone with dependants or irregular income may choose a different target.',
    ['Keep emergency savings for unexpected necessary costs.', 'Build gradually with a realistic first milestone.', 'A suitable target depends on personal circumstances.'],
    [
      quizQuestion('Which is a common emergency-fund use?', 'An urgent essential repair', ['A planned movie night', 'A routine purchase chosen because it is on sale', 'A long-planned holiday deposit'], 'Emergency savings are intended for unexpected necessary costs.'),
      quizQuestion('How can someone begin building a fund?', 'Choose a manageable milestone and save gradually', ['Borrow a large amount to fill it immediately', 'Wait until they can save a full year of income', 'Stop paying essential bills'], 'Small sustainable steps can begin a savings habit.'),
      quizQuestion('What determines a suitable emergency fund size?', 'A person’s costs, income stability and responsibilities', ['One fixed amount for every household', 'A guaranteed investment return', 'The size of a friend’s fund'], 'Needs differ, so a fund target should reflect personal circumstances.'),
    ],
  ),
  lesson(
    'smart-goals',
    'saving-planning',
    'Setting SMART Financial Goals',
    'Beginner',
    4,
    'A useful financial goal says what you are working toward and gives you a way to check progress. SMART is a planning framework: specific, measurable, achievable, relevant and time-bound. It helps make a goal clearer, but does not guarantee you will reach it.',
    ['Describe the five parts of a SMART goal.', 'Turn a vague intention into a measurable plan.', 'Review a goal when life changes.'],
    [
      { heading: 'Make the goal clear', body: '“Save more” is hard to measure. “Set aside ₹6,000 for a course fee by next June” names the purpose, amount and time frame. Check that the target is achievable after essential expenses and responsibilities.' },
      { heading: 'Track and adapt', body: 'Break a target into smaller milestones and review progress periodically. If income or costs change, revise the amount or date. Changing a plan is often more useful than keeping a target that no longer fits.' },
    ],
    'A student wants a ₹12,000 laptop repair and upgrade fund in 12 months. A starting plan is ₹1,000 per month, if that fits their budget. If not, they can set a longer time frame or lower target.',
    ['Specific goals are easier to act on than vague intentions.', 'Check the monthly amount against real income and needs.', 'Review the goal when circumstances change.'],
    [
      quizQuestion('Which is the clearest financial goal?', 'Save ₹6,000 for a course by next June', ['Become better with money someday', 'Spend less without tracking anything', 'Earn a lot more soon'], 'The example names a purpose, amount and time frame.'),
      quizQuestion('What should you do if a goal no longer fits your circumstances?', 'Review and adjust its amount or date', ['Hide the change and continue unchanged', 'Borrow without considering repayment', 'Assume every goal must be completed on time'], 'A plan should reflect changing circumstances.'),
      quizQuestion('What does the “measurable” part of SMART help with?', 'Checking progress against a clear target', ['Guaranteeing investment returns', 'Avoiding all expenses', 'Choosing a bank automatically'], 'A measurable target lets you see progress.'),
    ],
  ),
  lesson(
    'savings-accounts',
    'saving-planning',
    'Understanding Savings Accounts',
    'Beginner',
    4,
    'A savings account is a bank account used to hold money and make common deposits or withdrawals. Account features, charges, access methods and interest terms differ by provider and product, so read current official account information before choosing.',
    ['Describe common savings-account uses.', 'Identify terms to compare before opening an account.', 'Keep account security in mind.'],
    [
      { heading: 'Understand the terms', body: 'Check the minimum balance rules, service charges, withdrawal and transfer limits, interest calculation and payment terms, and how to get help. Ask the bank what happens if a requirement is not met. Do not assume every account offers the same features.' },
      { heading: 'Match the account to the purpose', body: 'A transaction account is useful for regular access, while money needed soon should generally not be placed somewhere difficult or costly to withdraw from. Compare access, safety features and terms; an advertised interest figure alone does not describe the whole product.' },
    ],
    'Before opening an account for a student stipend, compare the bank’s current balance requirements, debit-card fees, digital access and support channels. Verify details on the bank’s official website or branch.',
    ['Account features and charges vary.', 'Read current official terms before choosing.', 'Protect access credentials and review account activity.'],
    [
      quizQuestion('What should you compare between savings accounts?', 'Current fees, access rules and account terms', ['Only the account name', 'A friend’s old interest rate', 'A social-media promise'], 'Current official terms explain how the account works and what it costs.'),
      quizQuestion('Where should you verify account terms?', 'With the bank’s current official information', ['Only an old online post', 'A stranger asking for account details', 'An unrelated investment forum'], 'Official product information is the reliable place to check current terms.'),
      quizQuestion('What is a common use of a savings account?', 'Holding money and making deposits or withdrawals', ['Guaranteeing a particular investment return', 'Automatically improving a credit score', 'Replacing a financial plan'], 'Savings accounts are deposit accounts; they do not guarantee broader financial outcomes.'),
    ],
  ),
  lesson(
    'bank-accounts',
    'banking-credit',
    'Understanding Bank Accounts',
    'Beginner',
    4,
    'Banks offer different account types and services for receiving, holding and moving money. The account name alone is not enough to know whether it suits you; understand how you can use it and what conditions apply.',
    ['Recognize common reasons people use bank accounts.', 'Compare account features and charges.', 'Use official channels for account support.'],
    [
      { heading: 'Everyday account basics', body: 'People may use an account to receive salary or a stipend, pay bills, transfer money and keep savings. Access may be through a branch, card, online banking or an approved payment app. Features and restrictions vary by provider.' },
      { heading: 'Read before signing up', body: 'Check eligibility, minimum balance rules, charges, transaction limits, support options and how to report suspected fraud. Keep your contact details current with the bank and never share authentication codes with someone who contacts you unexpectedly.' },
    ],
    'A first-job employee compares two accounts using their actual needs: salary credit, nearby cash access, digital transfers, charges and customer support. They verify the latest details with each bank rather than choosing from a forwarded message.',
    ['Account types and terms vary between providers.', 'Compare fees, access and service needs.', 'Use verified channels and keep credentials private.'],
    [
      quizQuestion('What is a sensible way to compare bank accounts?', 'Check features, charges and access against your needs', ['Choose solely from a forwarded message', 'Assume all accounts have identical rules', 'Share your password with support'], 'The best comparison uses current terms and your actual needs.'),
      quizQuestion('What should you do with a one-time authentication code?', 'Keep it private and do not share it with callers', ['Read it to anyone claiming to be from a bank', 'Post it in a public group', 'Use it as your account password'], 'Authentication codes can authorize access or transactions and should remain private.'),
      quizQuestion('Where should you report a suspicious account message?', 'Through the bank’s independently verified official channel', ['By replying with your PIN', 'Using only the phone number in the suspicious message', 'To an unknown social-media account'], 'Use a contact channel you verify independently.'),
    ],
  ),
  lesson(
    'credit-score',
    'banking-credit',
    'What is a Credit Score?',
    'Beginner',
    5,
    'A credit score is one signal used by lenders when assessing credit applications. It summarizes information in a credit report, but it is not a complete picture of a person and it does not guarantee approval, a particular interest rate or a particular score.',
    ['Explain what a credit score represents.', 'Understand why repayments and credit use can matter.', 'Practice responsible borrowing habits.'],
    [
      { heading: 'What can influence a credit profile?', body: 'Credit reports can include repayment history, how much credit is being used compared with available limits, the length of credit history and other account information. Different scoring systems may weigh information differently. Check your report through an authorized provider and use its current guidance.' },
      { heading: 'Habits matter more than shortcuts', body: 'Pay obligations by their due dates where possible, borrow only after understanding total repayment, and review statements for errors. If you find incorrect information, follow the reporting provider’s official dispute process. Do not pay a stranger who promises to fix a score instantly.' },
      { heading: 'No guaranteed outcome', body: 'Lenders consider more than a score, and their criteria can differ. A score should not be treated as a promise of approval or as a measure of personal worth. If you are unsure about a credit product, read its terms and seek qualified guidance.' },
    ],
    'If a person has a credit-card bill due, checking the statement and planning payment before the due date can help avoid missed-payment records and extra charges under the card terms. The effect on an individual profile is not guaranteed or identical for everyone.',
    ['A score is a signal, not a guarantee of loan approval.', 'Repayment history and credit use can affect a credit profile.', 'Review reports and correct errors through official channels.'],
    [
      quizQuestion('What does a credit score represent?', 'One signal in a lender’s assessment of creditworthiness', ['A guaranteed loan approval', 'A person’s income', 'A promise of investment returns'], 'A score is one part of a credit assessment, not a guarantee.'),
      quizQuestion('Which habit is generally responsible?', 'Review bills and plan repayments by their due dates', ['Borrow without checking repayment terms', 'Ignore credit statements', 'Share account passwords to raise a score'], 'Understanding and managing repayments can help avoid preventable problems.'),
      quizQuestion('Can a particular score promise loan approval?', 'No, lenders consider other information and their own criteria', ['Yes, for every lender', 'Yes, if a friend has the same score', 'Yes, when an online ad says so'], 'Approval depends on lender criteria and individual circumstances.'),
    ],
  ),
  lesson(
    'credit-cards',
    'banking-credit',
    'Understanding Credit Cards',
    'Beginner',
    5,
    'A credit card lets a cardholder borrow up to a limit for eligible purchases. It is not extra income: the amount used must be repaid under the card’s terms. Paying only part of a bill may lead to interest and charges, depending on the agreement.',
    ['Explain the difference between card limit and available money.', 'Recognize statements, due dates and repayment terms.', 'Identify habits that reduce avoidable card risk.'],
    [
      { heading: 'Understand the bill', body: 'Read the statement for the total due, minimum amount due, payment date, fees and interest terms. Paying only the minimum may leave a balance that attracts charges. The exact terms vary, so use the issuer’s current documents.' },
      { heading: 'Use credit deliberately', body: 'Before a purchase, ask whether the repayment fits the budget. Do not treat the credit limit as a spending target. Keep the card and verification details secure, and contact the issuer through a verified channel if a transaction looks unfamiliar.' },
    ],
    'A cardholder makes a ₹3,000 purchase and sees it on the next statement. They check the due date and total amount, then plan repayment from their budget. They do not assume that paying the minimum clears the purchase without further cost.',
    ['Credit card spending is borrowing that must be repaid.', 'Read the full statement and current terms.', 'A credit limit is not a personal spending budget.'],
    [
      quizQuestion('What is a credit-card purchase?', 'Borrowed money that must be repaid under the card terms', ['A gift from the card issuer', 'An increase in monthly income', 'A guaranteed reward'], 'Credit cards provide a credit facility, not free income.'),
      quizQuestion('Why read the full card statement?', 'To check amounts, due dates, charges and terms', ['To avoid knowing the amount owed', 'To increase the credit limit automatically', 'To guarantee a refund'], 'The statement helps you understand what is due and when.'),
      quizQuestion('What does a card’s credit limit mean?', 'The maximum credit the issuer makes available under its terms', ['Money you are required to spend', 'Income you already own', 'A guarantee of approval for another loan'], 'A limit is available credit, not a spending recommendation.'),
    ],
  ),
  lesson(
    'loans-interest-emi',
    'banking-credit',
    'Loans, Interest and EMI Basics',
    'Beginner',
    5,
    'A loan is money borrowed under an agreement to repay it, usually with interest and possible fees. EMI commonly means an equated monthly instalment. Before borrowing, understand the full repayment schedule and whether each payment fits your budget.',
    ['Define principal, interest and EMI.', 'Identify loan terms to review.', 'Compare affordability with total cost.'],
    [
      { heading: 'The parts of a loan', body: 'Principal is the amount borrowed. Interest is the cost of borrowing under the agreement. An EMI is a scheduled instalment, but the amount alone does not show the full cost: term, fees, rate type, penalties and repayment conditions matter.' },
      { heading: 'Read the offer carefully', body: 'Check the amount received, total repayment, rate and whether it can change, fees, due dates, prepayment conditions and consequences of late payment. Compare official written offers and avoid pressure to sign immediately.' },
    ],
    'A phone seller advertises a small EMI. Before accepting, a buyer checks the number of instalments, any upfront payment, fees and total amount payable, then compares it with their monthly budget.',
    ['A loan creates a repayment obligation.', 'Compare total cost and terms, not only the EMI.', 'Borrow only after considering affordability and risk.'],
    [
      quizQuestion('What is the principal of a loan?', 'The amount borrowed before interest and other costs', ['The borrower’s credit score', 'A monthly bank fee in every case', 'The amount saved in an emergency fund'], 'Principal is the base amount borrowed.'),
      quizQuestion('Why is a low EMI advertisement not enough to compare loans?', 'Term, fees and total repayment also affect cost', ['EMI always means the loan is free', 'All loans have identical terms', 'The principal does not matter'], 'The installment amount alone does not show the full cost or duration.'),
      quizQuestion('What should a borrower review before agreeing?', 'Written repayment terms, costs and affordability', ['Only a salesperson’s verbal promise', 'Only the first instalment', 'A guaranteed return from an unrelated investment'], 'Reviewing the full agreement helps reveal obligations and risks.'),
    ],
  ),
  lesson(
    'what-is-investing',
    'investment-fundamentals',
    'What is Investing?',
    'Beginner',
    4,
    'Investing means using money to buy an asset with the hope that it will provide income or grow in value over time. Its value can also fall, and there is no guaranteed return. Investing is different from keeping cash for immediate needs.',
    ['Explain the basic idea of investing.', 'Recognize that investments involve risk.', 'Identify questions to ask before investing.'],
    [
      { heading: 'Return and risk go together', body: 'An investment may produce income or change in value. Outcomes depend on the asset and conditions and may be negative. Past performance does not ensure future results. Understand what you own, its costs, time horizon and the possibility of loss.' },
      { heading: 'Start with understanding', body: 'Before making a decision, learn how the product works, what it costs, how easy it is to sell and who regulates or provides it. Avoid pressure, guaranteed-return claims and investing money needed for near-term essentials.' },
    ],
    'A person compares a savings goal due next month with an investment that can fluctuate. Because the money is needed soon, they first consider access and the possibility that its value may be lower when needed.',
    ['Investments can rise or fall in value.', 'Understand the product, costs and time horizon.', 'Do not treat past returns or promotions as guarantees.'],
    [
      quizQuestion('What is investing?', 'Buying an asset with possible income or value growth and risk', ['A guaranteed way to increase money', 'The same as recording expenses', 'A promise that money cannot fall in value'], 'Investment outcomes are uncertain and can include losses.'),
      quizQuestion('What is a useful question before investing?', 'Can I explain the product, costs and risks?', ['Does an advertisement promise a sure profit?', 'Can I borrow without checking repayment?', 'Will this guarantee a high score?'], 'Understanding an asset and its risks is an important first step.'),
      quizQuestion('Does past performance guarantee future returns?', 'No, future outcomes can differ', ['Yes, always', 'Only when shared by a friend', 'Yes, if the chart is attractive'], 'Past results do not guarantee future results.'),
    ],
  ),
  lesson(
    'saving-vs-investing',
    'investment-fundamentals',
    'Saving vs Investing',
    'Beginner',
    4,
    'Saving and investing are different tools. Savings are commonly used for access and planned or unexpected needs. Investing aims for possible growth or income over time, but the value can change and losses are possible.',
    ['Compare the purpose of saving and investing.', 'Match money to its time horizon.', 'Recognize that access and risk differ.'],
    [
      { heading: 'Purpose and access', body: 'Money needed soon may need to be readily accessible and relatively stable. Investments may be more suitable for longer time frames, depending on the product and personal circumstances. Some assets can be difficult or costly to sell when needed.' },
      { heading: 'No one-size-fits-all order', body: 'People often consider near-term needs and resilience before taking investment risk, but the right plan depends on circumstances. Learn the product and consider qualified advice for personal decisions.' },
    ],
    'A student expects a course fee in four months and also has a distant goal. They think separately about safe access for the near-term fee and the risks of investing money they will not need soon.',
    ['Savings and investments serve different purposes.', 'Time horizon and access needs matter.', 'Investments may lose value, especially when timing matters.'],
    [
      quizQuestion('Which is a common priority for money needed very soon?', 'Access and understanding the risk of value changes', ['Seeking the highest possible return regardless of risk', 'Locking it away without checking terms', 'Borrowing to invest it'], 'Near-term money may need reliable access, depending on circumstances.'),
      quizQuestion('How do saving and investing differ?', 'Investing accepts value risk for possible growth or income', ['Saving always loses money', 'Investing guarantees a return', 'They are identical in every way'], 'Investing involves uncertainty and differs from holding savings.'),
      quizQuestion('What is important when matching money to a goal?', 'The time horizon and when the money may be needed', ['Only the name of the product', 'A stranger’s claimed return', 'A promise that values never change'], 'Timing and access help determine whether risks fit a goal.'),
    ],
  ),
  lesson(
    'risk-and-return',
    'investment-fundamentals',
    'Understanding Risk and Return',
    'Intermediate',
    5,
    'Risk is the possibility that an investment outcome differs from what you hope for, including losing some or all of the money. Return is the gain or loss over a period. Higher potential return does not mean a higher return is certain.',
    ['Define investment risk and return.', 'Recognize uncertainty and possible loss.', 'Understand diversification at a basic level.'],
    [
      { heading: 'Risk has more than one shape', body: 'Prices can move, an issuer may face difficulty, inflation may reduce purchasing power, or an asset may be hard to sell quickly. Different investments carry different kinds of risk. A product description should explain what can go wrong as well as what could go well.' },
      { heading: 'Diversification in plain language', body: 'Diversification means spreading exposure rather than relying on one asset or source. It may reduce the effect of one specific problem, but it cannot remove all risk or guarantee a profit.' },
    ],
    'If someone puts all planned investment money into one company, a problem at that company can affect the whole amount. Holding different types of assets may spread some risks, but overall values can still fall together.',
    ['Return may be positive or negative.', 'Higher potential return is not a promise.', 'Diversification can spread some risks but cannot eliminate them.'],
    [
      quizQuestion('What does investment risk include?', 'The possibility of loss or a different-than-expected outcome', ['A guaranteed gain', 'A fixed bank balance in every product', 'The number of pages in a report'], 'Risk is uncertainty about outcomes, including possible loss.'),
      quizQuestion('What can diversification do?', 'Spread exposure to some specific risks', ['Remove every risk', 'Guarantee a profit', 'Ensure all assets rise together'], 'Diversification may reduce concentration risk but cannot eliminate overall risk.'),
      quizQuestion('Does higher potential return mean a return is certain?', 'No, actual results may differ and losses are possible', ['Yes, by definition', 'Yes, if an ad says so', 'Only for a short time'], 'Potential return is not a guarantee.'),
    ],
  ),
  lesson(
    'mutual-funds',
    'investment-fundamentals',
    'What are Mutual Funds?',
    'Beginner',
    5,
    'A mutual fund pools money from multiple investors and invests according to a stated approach. Each investor holds units representing a share of the fund. Fund values can rise or fall, and fees, risks and rules depend on the specific fund.',
    ['Describe how a pooled fund works.', 'Recognize the role of the fund objective and costs.', 'Know where to verify current product documents.'],
    [
      { heading: 'Read the fund information', body: 'Learn the fund’s objective, asset mix, risks, costs, exit rules and who manages it. A fund can lose value. Different funds can behave very differently even if their names sound similar.' },
      { heading: 'Do not choose from a slogan', body: 'A past-return chart, influencer post or “best fund” list does not tell you whether a fund fits your needs. Read current official documents and consider your time horizon and ability to handle losses. This lesson is general education, not a recommendation.' },
    ],
    'Before considering a fund, a learner reads its official information to understand whether it holds shares, bonds or other assets, what it costs and how its value may move.',
    ['A mutual fund pools investors’ money under a stated approach.', 'Funds have different risks, objectives and costs.', 'Verify current information from official documents.'],
    [
      quizQuestion('What does a mutual fund generally do?', 'Pools investor money and invests it under a stated approach', ['Guarantees the same return to every investor', 'Lends without any risk', 'Replaces a bank account in all cases'], 'A fund pools contributions and invests according to its objective.'),
      quizQuestion('What should a learner check about a fund?', 'Its objective, risks, costs and current documents', ['Only its recent best month', 'An anonymous guaranteed-return message', 'Only the color of its logo'], 'Official fund information explains important terms and risks.'),
      quizQuestion('Can a mutual fund’s value fall?', 'Yes, its value can rise or fall', ['No, all funds guarantee growth', 'Only when an investor reads the factsheet', 'No, if it is popular'], 'Fund values depend on their holdings and market conditions.'),
    ],
  ),
  lesson(
    'stocks-and-bonds',
    'investment-fundamentals',
    'What are Stocks and Bonds?',
    'Beginner',
    5,
    'A stock generally represents ownership in a company. A bond generally represents money lent to an issuer under stated terms. They are different kinds of investments, and both can carry risk; their values and outcomes are not guaranteed.',
    ['Distinguish basic stock and bond concepts.', 'Recognize that each can involve loss or issuer risk.', 'Look beyond labels when learning about an investment.'],
    [
      { heading: 'Stocks: ownership', body: 'A shareholder owns a small interest in a company. The share price can move with company and market conditions. Some companies may pay dividends, but payments are not guaranteed.' },
      { heading: 'Bonds: lending', body: 'A bond investor lends to an issuer such as a company or government under specified terms. Risks can include the issuer failing to pay, price changes and inflation. Read the particular bond details rather than assuming all bonds are alike.' },
    ],
    'A learner compares a share in a company with a bond issued by an organization. One represents ownership; the other is a loan under terms. Neither label alone tells them the full risk or whether it fits a goal.',
    ['Stocks represent ownership; bonds represent lending under terms.', 'Prices and payments can vary.', 'Understand issuer, terms and risks before making decisions.'],
    [
      quizQuestion('What does a stock generally represent?', 'An ownership interest in a company', ['A guaranteed loan approval', 'A bank account fee', 'A promise of fixed return'], 'A stock generally represents ownership in a company.'),
      quizQuestion('What does a bond generally represent?', 'A loan to an issuer under stated terms', ['Ownership of every company', 'A guaranteed savings account', 'A tax refund'], 'Bondholders lend to the issuer under the bond terms.'),
      quizQuestion('Are dividends on shares always guaranteed?', 'No, payments depend on the company and its decisions', ['Yes, for every stock', 'Yes, at a fixed amount', 'Only for new investors'], 'Dividends are not guaranteed.'),
    ],
  ),
  lesson(
    'compound-interest',
    'investment-fundamentals',
    'Understanding Compound Interest',
    'Beginner',
    5,
    'Compound interest is interest calculated on an original amount plus interest already added, when the product’s terms allow it. Over time, growth can build on earlier growth. The result depends on the rate, timing, fees, taxes and product terms; it is not a promise of investment performance.',
    ['Explain simple and compound interest.', 'Understand why time and compounding frequency matter.', 'Read a hypothetical example without mistaking it for a forecast.'],
    [
      { heading: 'Simple versus compound', body: 'With simple interest, interest is calculated only on the original principal for the stated period. With compounding, previously added interest can also earn interest in later periods. Actual products may use different calculations, so check the terms.' },
      { heading: 'Time and consistency', body: 'More time can allow more compounding periods, but the outcome is not guaranteed. Contributions, withdrawals, fees, tax treatment and changing rates can change results. A calculation that assumes one fixed rate is only an illustration.' },
      { heading: 'Use examples carefully', body: 'A hypothetical calculation is useful for learning the mechanism, not predicting what an account or investment will earn. Never rely on a made-up rate as an expected return.' },
    ],
    'Hypothetical illustration only: ₹10,000 left untouched for 2 years at a fixed 5% annual rate, compounded once a year, would become ₹11,025 before any fees or taxes: ₹10,000 × 1.05 × 1.05. This assumes a constant rate and is not an actual product quote or guaranteed return.',
    ['Simple interest applies to principal; compound interest can include earlier interest.', 'More periods can change the result.', 'The example is hypothetical; actual rates and returns are not guaranteed.'],
    [
      quizQuestion('What is a key feature of compound interest?', 'Later interest may be calculated on earlier interest too', ['It is always paid only on fees', 'It guarantees an investment profit', 'It applies only to cash withdrawals'], 'Compounding can add growth on previously added interest.'),
      quizQuestion('What does the ₹10,000 example represent?', 'A hypothetical calculation under stated assumptions', ['A guaranteed bank rate', 'A promise of actual investment returns', 'A current tax rule'], 'The example is deliberately hypothetical and depends on a fixed assumed rate.'),
      quizQuestion('What can affect the actual result?', 'Rate changes, timing, fees and product terms', ['Only the lesson title', 'Nothing once money is deposited', 'Only the number of quiz questions'], 'Real products have terms and conditions that change outcomes.'),
    ],
  ),
  lesson(
    'inflation',
    'investment-fundamentals',
    'What is Inflation?',
    'Beginner',
    4,
    'Inflation is a general rise in prices over time. When prices rise, the same amount of money may buy fewer goods and services than before. The effect differs across households because people buy different things and prices do not all change equally.',
    ['Explain inflation in everyday language.', 'Understand purchasing power.', 'Compare price changes without assuming every cost moves equally.'],
    [
      { heading: 'Purchasing power', body: 'If a basket of everyday items costs more later, the same rupee amount buys less of that basket. This is why people consider inflation when planning long-term goals. It does not mean every item’s price rises at the same time or rate.' },
      { heading: 'Plan with uncertainty', body: 'Future prices are uncertain. A goal estimate may need review over time. Do not assume an investment will beat inflation: returns can vary and may be negative.' },
    ],
    'If a student’s usual snack and commute together cost ₹100 today and later cost ₹110, ₹100 no longer covers the same basket. This small example illustrates purchasing power; it is not an inflation forecast.',
    ['Inflation describes a broad rise in prices over time.', 'Purchasing power is what money can buy.', 'Individual prices and household experiences differ.'],
    [
      quizQuestion('What can happen to purchasing power during inflation?', 'The same amount may buy fewer goods and services', ['Money always buys more', 'Every item price stays fixed', 'All wages automatically rise at the same pace'], 'When prices rise, the same amount may cover less.'),
      quizQuestion('Do all prices rise by the same amount?', 'No, different prices can change differently', ['Yes, always', 'Only food prices change', 'No prices ever change'], 'Inflation is a broad measure; individual prices can differ.'),
      quizQuestion('Does an investment automatically beat inflation?', 'No, investment returns are uncertain', ['Yes, every year', 'Only if advertised', 'Yes, with no risk'], 'There is no guaranteed investment outcome.'),
    ],
  ),
  lesson(
    'recognizing-scams',
    'financial-safety',
    'Recognizing Financial Scams',
    'Beginner',
    5,
    'Scams often use urgency, fear, impersonation or promises that sound too good to be true. They may arrive through calls, messages, websites, social media or in person. Pause before acting and verify the request independently.',
    ['Spot common pressure tactics.', 'Use independent channels to verify requests.', 'Know what to do if money or information may be at risk.'],
    [
      { heading: 'Warning signs', body: 'Be cautious if someone asks for a PIN, password, one-time code or remote access; demands immediate payment; threatens account closure; or promises unusually certain returns. A familiar logo or caller ID can be copied.' },
      { heading: 'Pause and verify', body: 'Do not use a phone number or link supplied in a suspicious message. Contact the institution using its official app, website or a number you independently verify. Avoid sending money to “unlock” a prize or recover funds.' },
      { heading: 'If something happened', body: 'Contact your bank or payment provider quickly using official channels to ask about securing the account or transaction. Preserve messages and transaction details. Use current official reporting channels in your area; do not pay an unsolicited “recovery agent”.' },
    ],
    'A caller says your bank account will be blocked unless you read out an OTP. You end the call and contact the bank using the number on its official website or card. You do not share the code.',
    ['Urgency and secrecy are common scam signals.', 'Verify independently and never share authentication codes.', 'Contact the bank promptly if information or money may be at risk.'],
    [
      quizQuestion('A caller asks you to share an OTP to stop an account block. What should you do?', 'Do not share it; contact the bank through a verified channel', ['Read it quickly so the caller can help', 'Send it in a text message', 'Post it in a group for advice'], 'Authentication codes should remain private; verify the claim independently.'),
      quizQuestion('Which is a warning sign?', 'Pressure to act immediately and keep the request secret', ['A bank asking you to read public product terms', 'Taking time to verify a message', 'Using a contact number you independently checked'], 'Pressure and secrecy are common tactics used to prevent verification.'),
      quizQuestion('What is a sensible first step after a suspicious payment?', 'Contact the bank or provider promptly through official channels', ['Pay a stranger who promises recovery', 'Delete all messages immediately', 'Share more codes with the caller'], 'The provider may advise steps to secure the account or report the transaction.'),
    ],
  ),
  lesson(
    'upi-safety',
    'financial-safety',
    'UPI Safety and Digital Payment Security',
    'Beginner',
    4,
    'Digital payments can be convenient, but a payment request is still a request to move money. Check what action you are approving, who receives the payment and the amount before confirming.',
    ['Distinguish receiving money from approving a payment.', 'Check payment details before authorizing.', 'Protect UPI PINs and device access.'],
    [
      { heading: 'Understand the action', body: 'A request to enter a UPI PIN generally authorizes a payment; it is not needed just to receive money. Read the screen carefully. Do not approve a collect request or scan a QR code unless you understand who will receive money and why.' },
      { heading: 'Protect your account', body: 'Never share your UPI PIN, OTP or screen-sharing access. Keep your phone locked, use official apps and update them through trusted app stores. If a payment looks unfamiliar, contact your bank or payment provider using official support.' },
    ],
    'A buyer is told to scan a QR code to receive a refund and enter a UPI PIN. They stop: entering the PIN may authorize sending money. They contact the merchant using a known official channel instead.',
    ['Check the recipient and amount before confirming.', 'A UPI PIN is not required merely to receive money.', 'Do not share PINs, OTPs or remote access.'],
    [
      quizQuestion('What should you do before approving a UPI payment?', 'Check the recipient, amount and purpose shown on screen', ['Approve every request quickly', 'Share your PIN with the receiver', 'Assume a QR code only receives money'], 'Reviewing the payment details helps prevent unintended transfers.'),
      quizQuestion('Is a UPI PIN generally needed just to receive money?', 'No, entering it may authorize a payment', ['Yes, for every incoming payment', 'Only when a caller asks', 'Yes, if the QR code is blue'], 'A PIN is used to authorize payments, not simply to receive money.'),
      quizQuestion('How should you respond to an unfamiliar payment?', 'Contact your bank through a verified official channel', ['Share an OTP with the sender', 'Install a remote-access app at their request', 'Post your PIN publicly'], 'Use official support and keep authentication details private.'),
    ],
  ),
  lesson(
    'protecting-information',
    'financial-safety',
    'Protecting Personal Financial Information',
    'Beginner',
    4,
    'Financial information can be misused if it reaches the wrong person. Protect account credentials, identity documents and transaction details, and share only what is needed through a verified and secure channel.',
    ['Identify information that should be protected.', 'Use safer account habits.', 'Respond thoughtfully to unexpected information requests.'],
    [
      { heading: 'Protect credentials and documents', body: 'Use unique strong passwords where possible, enable available security features and keep devices updated. Do not share PINs, passwords or OTPs. Be careful when sending identity documents; confirm why they are needed, who receives them and how they will be handled.' },
      { heading: 'Watch for unusual activity', body: 'Review account alerts and statements. If you suspect access or identity misuse, contact the affected institution through verified channels, secure accounts and follow its current reporting guidance.' },
    ],
    'A person receives an unexpected message asking for a photo of an identity document and card details to “verify a refund”. They do not reply; they contact the company using a known official channel to check whether the request is genuine.',
    ['Keep passwords, PINs and OTPs private.', 'Verify the recipient and purpose before sharing documents.', 'Act quickly through official channels if you suspect misuse.'],
    [
      quizQuestion('What should remain private?', 'Passwords, PINs and one-time codes', ['Public bank branch address', 'Published account terms', 'General financial education content'], 'Credentials and authentication codes can grant account access or authorize actions.'),
      quizQuestion('What should you check before sending an identity document?', 'The purpose, recipient and secure sharing channel', ['Whether the message uses an official-looking logo only', 'Whether a stranger says it is urgent', 'Nothing; send it to any requester'], 'Verify who needs the document and how it will be handled.'),
      quizQuestion('What is a sensible response to suspected account misuse?', 'Contact the institution through a verified official channel', ['Share more details with the unexpected caller', 'Ignore all account alerts', 'Pay an unknown recovery service upfront'], 'The institution can advise on securing the account and next steps.'),
    ],
  ),
  lesson(
    'basic-insurance',
    'financial-safety',
    'Understanding Basic Insurance',
    'Beginner',
    5,
    'Insurance is a contract that may provide financial protection against specified events in exchange for a premium and subject to policy terms. It does not cover every loss automatically. The policy wording, exclusions, limits and claim process matter.',
    ['Explain insurance as risk-sharing under a contract.', 'Identify policy terms to read.', 'Avoid buying based only on a sales promise.'],
    [
      { heading: 'What a policy says', body: 'Read what events are covered, what is excluded, waiting periods if any, limits, deductibles or co-payments, premium due dates and claim steps. Terms vary by product. Ask for unclear points in writing and check the insurer and product through official sources.' },
      { heading: 'Match cover to a need', body: 'Insurance decisions depend on a person’s responsibilities, existing cover, affordability and risks. Do not assume a policy will pay every claim or buy solely because someone creates urgency. For personal decisions, consider a qualified, appropriately regulated professional.' },
    ],
    'Before choosing health cover, a family checks who is covered, what exclusions and limits apply, how claims are made and what the current premium is. They rely on the policy wording, not only a brief sales conversation.',
    ['Insurance offers defined protection under contract terms.', 'Check exclusions, limits, costs and claim steps.', 'Coverage and suitability are personal; no policy covers everything.'],
    [
      quizQuestion('What determines what an insurance policy covers?', 'The policy terms, including exclusions and limits', ['A salesperson’s informal promise alone', 'A social-media comment', 'The policy title only'], 'The written contract explains coverage and conditions.'),
      quizQuestion('What should you check before choosing a policy?', 'Coverage, exclusions, costs and claim process', ['Only the premium amount', 'Only the logo', 'A guaranteed claim for every event'], 'Understanding both coverage and limitations helps set expectations.'),
      quizQuestion('Does insurance automatically cover every loss?', 'No, coverage depends on the policy terms', ['Yes, every policy covers every event', 'Yes, if paid monthly', 'Only if the loss is inconvenient'], 'Policies specify covered events and exclusions.'),
    ],
  ),
  lesson(
    'income-tax-intro',
    'tax-awareness',
    'Introduction to Income Tax in India',
    'Beginner',
    4,
    'Income tax is a tax on income under applicable law. People may have different tax situations depending on income sources, eligibility, timing and rules in force. This lesson introduces terms only and does not state current rates, thresholds or filing requirements.',
    ['Explain the broad idea of income tax.', 'Recognize why personal situations differ.', 'Find current information through official sources.'],
    [
      { heading: 'Start with the concept', body: 'Tax rules define how certain income is treated and what responsibilities may apply. Salary, business or other income can have different reporting details. A person should not assume another person’s tax situation or an old online article applies to them.' },
      { heading: 'Check current guidance', body: 'Rates, thresholds, deadlines and procedures can change. When you need current information, consult the official Income Tax Department resources or a qualified tax professional. This beginner lesson is not a filing guide.' },
    ],
    'A new employee receives salary documents and keeps them organized. Before making a filing decision, they check current official guidance or ask a qualified professional rather than relying on a tax example from a prior year.',
    ['Income-tax responsibilities depend on current rules and personal facts.', 'Do not rely on outdated rates or thresholds.', 'Use official information or qualified tax help for current decisions.'],
    [
      quizQuestion('What is income tax broadly related to?', 'Tax treatment of income under applicable law', ['A guaranteed investment return', 'A bank account password', 'A universal fee identical for every person'], 'Income tax rules apply to income, with details depending on law and personal facts.'),
      quizQuestion('Where should current tax requirements be checked?', 'Official tax resources or a qualified tax professional', ['An undated social-media post', 'A friend’s old return only', 'A message asking for an OTP'], 'Tax rules can change; official guidance is the right source.'),
      quizQuestion('Does this introductory lesson provide current tax rates?', 'No, it avoids changeable rates and filing instructions', ['Yes, for every financial year', 'Yes, and they never change', 'Yes, based on the reader’s salary'], 'The lesson is general education and intentionally does not state current rates.'),
    ],
  ),
  lesson(
    'taxable-income',
    'tax-awareness',
    'Understanding Taxable Income',
    'Beginner',
    4,
    'Taxable income is a legal concept used to determine how much income is subject to tax after applying the rules that are relevant to a person. The calculation can depend on income type, deductions or other provisions and the rules for the relevant year.',
    ['Understand that taxable income is not always the same as total receipts.', 'Recognize that rules vary by year and personal situation.', 'Know when to seek current guidance.'],
    [
      { heading: 'Income needs classification', body: 'A person may receive money from more than one source. The law may classify sources differently, and records help explain what was received. Do not assume every receipt is treated identically or that an online calculator includes all facts.' },
      { heading: 'Avoid outdated assumptions', body: 'Tax treatment, allowed adjustments and filing details can change. Check the official guidance for the applicable year or consult a qualified professional. This lesson does not give a tax calculation or personal tax advice.' },
    ],
    'A freelancer receives client payments and also has documented work expenses. They organize records and verify how the applicable rules treat those items, rather than equating total deposits with taxable income automatically.',
    ['Taxable income is determined under applicable rules.', 'Different sources and facts can matter.', 'Check current-year official guidance before acting.'],
    [
      quizQuestion('Is taxable income always identical to all money received?', 'Not necessarily; applicable rules and income types matter', ['Yes, in every situation', 'No money received is ever taxable', 'It is always the same as savings'], 'Taxable income is a legal calculation and can differ from total receipts.'),
      quizQuestion('Why keep records of income sources?', 'They help explain amounts and support accurate review', ['They guarantee a refund', 'They replace current tax rules', 'They ensure no filing responsibilities exist'], 'Records help a person or professional review the facts.'),
      quizQuestion('What should someone do before relying on a tax calculation?', 'Check official guidance for the relevant year or seek qualified help', ['Use a calculator with no date or source', 'Copy a stranger’s return', 'Assume rules never change'], 'Tax provisions can change, so current reliable guidance matters.'),
    ],
  ),
  lesson(
    'financial-records',
    'tax-awareness',
    'Why Financial Records Matter',
    'Beginner',
    3,
    'Clear financial records make it easier to understand spending, check payments, prepare for important conversations and support administrative tasks. Keep only what is useful, store it safely and follow current requirements for any official process.',
    ['Identify useful everyday financial records.', 'Organize records without oversharing them.', 'Protect documents and check retention needs.'],
    [
      { heading: 'What might be useful?', body: 'Depending on the person, useful records may include salary documents, invoices, bank statements, insurance policies, loan statements and payment confirmations. What to keep and for how long depends on the purpose and applicable rules.' },
      { heading: 'Store information thoughtfully', body: 'Use a secure location, limit access and avoid sending sensitive documents through unverified links. Make sure a backup is protected too. For tax, legal or financial claims, check current official requirements or ask a qualified professional.' },
    ],
    'A young professional saves monthly payslips and loan statements in a protected folder with clear dates. When reviewing a payment, they can find the relevant record without posting it in a public chat.',
    ['Organized records help explain and check financial activity.', 'Keep documents secure and share only when necessary.', 'Retention requirements depend on purpose and current rules.'],
    [
      quizQuestion('Why can financial records be useful?', 'They help review payments and explain financial activity', ['They guarantee a loan', 'They replace a budget', 'They make every document public'], 'Records can support reviews and administrative processes.'),
      quizQuestion('How should sensitive documents be shared?', 'Only when needed, through a verified and secure channel', ['With anyone who asks urgently', 'In a public group', 'Along with passwords and OTPs'], 'Limit access and verify the recipient and channel.'),
      quizQuestion('How long should every record be kept?', 'It depends on the document purpose and applicable requirements', ['One fixed duration applies to all records', 'Never keep any records', 'Keep every document publicly'], 'Retention periods differ; check current requirements for the purpose.'),
    ],
  ),
]

export function getEducationCategory(id: EducationCategoryId) {
  return EDUCATION_CATEGORIES.find((category) => category.id === id) ?? EDUCATION_CATEGORIES[0]
}

export function getEducationLesson(id: string) {
  return EDUCATION_LESSONS.find((item) => item.id === id)
}

export function lessonsInCategory(id: EducationCategoryId) {
  return EDUCATION_LESSONS.filter((item) => item.categoryId === id)
}
