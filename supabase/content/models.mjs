// Model answers (docs/PREMIUM_PLAN.md 4.3): one for every Writing prompt and Speaking set in
// writing-speaking.mjs. Original writing only, in clear English a strong student could
// really produce: natural, not showy. build-models.mjs checks them.
//   writing: { slug, answer, notes }
//   speaking: { slug, part1: [one answer per question], part2, part3: [one per question], notes }
//   note: { quote (word for word from the answer), note, criterion }
// criterion: writing task | coherence | vocabulary | grammar; speaking fluency | vocabulary | grammar

export const writingModels = [
  {
    slug: "writing-diagnostic",
    answer: `I partly agree that young people should do unpaid community work, but I do not think it should be compulsory.

On the one hand, helping in the community teaches skills that school often cannot. A teenager who volunteers at a food bank, for example, learns to work in a team, speak to strangers and take responsibility. These experiences can also help them decide what career they want.

On the other hand, many young people already have very little free time. Some work part-time to support their families, and others need their evenings for study. Forcing them to give up even more hours could be unfair and might make them resent the work.

In my view, the best approach is to encourage community work rather than require it, for instance by giving students credit for it at school.`,
    notes: [
      { quote: "I partly agree that young people should do unpaid community work, but I do not think it should be compulsory.", note: "The opinion is clear in the first sentence, and it answers the exact question: 'required'.", criterion: "task" },
      { quote: "A teenager who volunteers at a food bank, for example,", note: "One specific example makes the point real. One good example beats three vague ones.", criterion: "task" },
      { quote: "On the other hand,", note: "Each paragraph starts with a signpost, so the reader always knows which side is coming.", criterion: "coherence" },
      { quote: "might make them resent the work", note: "'Resent' is a precise word: stronger and clearer than 'not like'.", criterion: "vocabulary" },
      { quote: "encourage community work rather than require it", note: "'Rather than' compares two choices in one short sentence.", criterion: "grammar" },
    ],
  },
  {
    slug: "writing-t2-online-learning",
    answer: `More universities now offer courses that are taught partly or entirely online. In my opinion, the benefits of this trend are greater than the drawbacks, as long as universities keep some face-to-face contact.

The main advantage is access. Students who live far from a city, who work full-time or who care for children can now study for a degree without moving or giving up their jobs. Online courses are also often cheaper, because students save on rent and travel. In addition, recorded lectures allow learners to replay difficult explanations as many times as they need, which is impossible in a crowded lecture hall.

There are, however, real disadvantages. Studying alone at a screen can be isolating, and some students find it hard to stay motivated without a fixed timetable. Practical subjects such as medicine or engineering also need laboratories and hands-on training that cannot happen through a laptop. Finally, not every student has a fast internet connection or a quiet place to work, so online courses can leave the poorest students further behind instead of helping them catch up.

Most of these problems can be reduced. Universities can combine online lectures with regular small-group seminars on campus, and they can lend equipment to students who need it. Practical subjects can keep their laboratory sessions in person while moving theory classes online.

In conclusion, online learning opens university education to many people who were shut out before. Its weaknesses are real, but they can largely be managed, so I believe the advantages clearly outweigh the disadvantages.`,
    notes: [
      { quote: "In my opinion, the benefits of this trend are greater than the drawbacks, as long as universities keep some face-to-face contact.", note: "The question asks which side is bigger. The introduction answers it at once, with a small condition that makes the view sound thoughtful.", criterion: "task" },
      { quote: "The main advantage is access.", note: "A short topic sentence tells the reader what the whole paragraph is about.", criterion: "coherence" },
      { quote: "Students who live far from a city, who work full-time or who care for children", note: "Three relative clauses in a row show range without making the sentence hard to follow.", criterion: "grammar" },
      { quote: "There are, however, real disadvantages.", note: "Putting 'however' in the middle of the sentence is a natural way to vary linking words.", criterion: "coherence" },
      { quote: "Most of these problems can be reduced.", note: "This paragraph links back to the disadvantages, which is how the essay can still say the advantages win.", criterion: "task" },
      { quote: "opens university education to many people who were shut out before", note: "'Shut out' is a natural phrasal verb; it says more than 'could not go'.", criterion: "vocabulary" },
    ],
  },
  {
    slug: "writing-t2-city-traffic",
    answer: `In many large cities, journeys that should take twenty minutes now take an hour. This essay will explain the main causes of this congestion and suggest some ways to reduce it.

The most obvious cause is the rising number of private cars. As incomes grow, more families can afford a car, and many see it as more comfortable and reliable than public transport. A second cause is the way cities have grown. When homes are built on the edge of a city but jobs stay in the centre, millions of people have to travel the same routes at the same times every day. Poor public transport makes the problem worse: if buses are slow, crowded or unsafe, people who have a choice will drive.

Several measures could help. First, governments should invest in fast, frequent public transport, such as metro lines or buses with their own lanes. People leave their cars at home only when the alternative is genuinely better. Second, some cities, including London and Singapore, charge drivers a fee to enter the busiest areas at peak times. This reduces traffic and raises money that can be spent on transport. Third, employers can help by allowing flexible hours or working from home, so that fewer people travel during the rush hour.

In conclusion, traffic congestion is mainly caused by more cars, cities that spread outwards and weak public transport. A mix of better public transport, charges for driving in busy areas and more flexible working would make city traffic far more manageable.`,
    notes: [
      { quote: "This essay will explain the main causes of this congestion and suggest some ways to reduce it.", note: "The question has two parts. The introduction promises both, and the essay gives each one its own paragraph.", criterion: "task" },
      { quote: "A second cause is the way cities have grown.", note: "'The most obvious cause … A second cause …' makes the order easy to follow without 'firstly' in every line.", criterion: "coherence" },
      { quote: "if buses are slow, crowded or unsafe, people who have a choice will drive", note: "A real conditional sentence shows cause and effect in one clear line.", criterion: "grammar" },
      { quote: "People leave their cars at home only when the alternative is genuinely better.", note: "After each measure, one sentence explains why it works. That is what 'develop your ideas' means.", criterion: "task" },
      { quote: "charge drivers a fee to enter the busiest areas at peak times", note: "Topic words used correctly ('peak times', 'rush hour', 'congestion') show a good lexical resource.", criterion: "vocabulary" },
    ],
  },
  {
    slug: "writing-t2-ai-teachers",
    answer: `As artificial intelligence improves, some people predict that computers will one day take the place of teachers. Others argue that human teachers will always be needed. In my view, AI will change teaching a great deal, but it will not replace teachers.

Those who expect AI to replace teachers have some strong arguments. AI tutors are available at any hour, never lose patience and can adjust each exercise to the level of the individual student. A learner who is weak at fractions, for instance, can receive endless practice with instant feedback, something a teacher with thirty pupils cannot provide. AI is also cheap once it has been built, so it could bring good teaching to places that have too few teachers.

However, there are good reasons to believe that teachers will remain essential. School is not only about learning facts. Teachers notice when a child is unhappy, manage arguments between classmates and help young people learn to work together. They also inspire students: many adults can name one teacher who made them love a subject, and it is hard to imagine a program having the same effect. In addition, children need someone to make sure they actually study, and a screen is easy to ignore.

In my opinion, the most likely future is one in which teachers use AI as a tool. Software can take over marking and repetitive practice, which would give teachers more time for the parts of the job that only people can do.

In conclusion, although AI will become an important part of education, the human side of teaching means that teachers will continue to be necessary.`,
    notes: [
      { quote: "In my view, AI will change teaching a great deal, but it will not replace teachers.", note: "'Discuss both views and give your opinion' needs your opinion as well. It appears in the introduction and again at the end.", criterion: "task" },
      { quote: "Those who expect AI to replace teachers have some strong arguments.", note: "The other side is presented fairly before it is answered. This makes the final opinion more convincing.", criterion: "task" },
      { quote: "something a teacher with thirty pupils cannot provide", note: "A short phrase after a comma adds a comparison without starting a new sentence.", criterion: "grammar" },
      { quote: "School is not only about learning facts.", note: "A short, plain sentence after long ones gives the paragraph a clear turning point.", criterion: "coherence" },
      { quote: "Software can take over marking and repetitive practice", note: "'Take over' and 'repetitive' are precise, natural choices for the topic.", criterion: "vocabulary" },
    ],
  },
  {
    slug: "writing-t1-internet-use",
    answer: `The bar chart compares the percentage of people in four age groups who used the internet every day in one country in 2010 and 2020.

Overall, daily internet use rose sharply in every age group over the decade. Younger people used the internet most in both years, but the gap between the youngest and oldest groups became smaller.

In 2010, 78% of 16- to 24-year-olds went online daily, compared with 64% of those aged 25 to 44. By 2020, these figures had climbed to 97% and 92% respectively, which means that almost everyone in these groups used the internet every day.

The increases were even more dramatic among older people. The proportion of 45- to 64-year-olds using the internet daily nearly doubled, from 38% to 75%. The over-65s started from a very low point, just 12% in 2010, but this figure almost quadrupled to 46% in 2020. Even so, this group remained the least connected by a wide margin.`,
    notes: [
      { quote: "Overall, daily internet use rose sharply in every age group over the decade.", note: "The overview gives the big picture with no numbers. Task 1 reports without an overview rarely reach Band 7.", criterion: "task" },
      { quote: "the gap between the youngest and oldest groups became smaller", note: "A key feature is a comparison, not just a list of numbers.", criterion: "task" },
      { quote: "had climbed to 97% and 92% respectively", note: "The past perfect with 'by 2020' and the word 'respectively' report two figures cleanly in one sentence.", criterion: "grammar" },
      { quote: "nearly doubled, from 38% to 75%", note: "'Doubled' and 'quadrupled' describe the size of a change, which is more useful than repeating 'increased'.", criterion: "vocabulary" },
      { quote: "The increases were even more dramatic among older people.", note: "The body paragraphs group the data (younger, then older) instead of going through each bar in turn.", criterion: "coherence" },
    ],
  },
  {
    slug: "writing-t1-energy-mix",
    answer: `The chart shows how one country produced its electricity in 2000 and 2022, broken down into four sources.

Overall, the country became much less dependent on coal, while solar and wind power grew from almost nothing into a major source. By 2022, the four sources were far more evenly balanced than they had been in 2000.

Coal was by far the largest source in 2000, providing 55% of all electricity. Over the following 22 years, its share fell to 30%, although it remained the single biggest source. Gas moved in the opposite direction, rising from 20% to 28%.

The most striking change was in solar and wind power, which accounted for only 3% of production in 2000 but 24% in 2022, an eightfold increase. Hydro power, by contrast, declined slightly, from 22% to 18%. As a result, solar and wind had overtaken hydro by the end of the period and were almost as important as gas.`,
    notes: [
      { quote: "the country became much less dependent on coal, while solar and wind power grew from almost nothing into a major source", note: "The overview names the two biggest trends. A reader who stops here still knows the main story.", criterion: "task" },
      { quote: "although it remained the single biggest source", note: "A detail that stops the reader drawing the wrong conclusion: coal fell, but it was still first.", criterion: "task" },
      { quote: "Gas moved in the opposite direction", note: "This links the gas figures to the coal paragraph before it, instead of starting a new topic from nowhere.", criterion: "coherence" },
      { quote: "accounted for only 3% of production", note: "'Accounted for' and 'share' are the natural words for parts of a whole.", criterion: "vocabulary" },
      { quote: "had overtaken hydro by the end of the period", note: "Past perfect with 'by' shows one change was complete before a point in time.", criterion: "grammar" },
    ],
  },
  {
    slug: "writing-t1-general-letter",
    answer: `Dear Mr Patel,

I am writing about the heating in my flat at 14 Elm Road, which stopped working on 3 November. I phoned your office the next day and left a message, but I have not yet received a reply, so I am writing to ask you to deal with the problem as soon as possible.

At first, only the radiators in the bedrooms were cold, but now none of them work at all, and the hot water is only warm. Since the weather turned cold last week, the temperature inside the flat has fallen to around 12 degrees in the evenings. I have been using a small electric heater, which is expensive to run, and I have had to work from a café on some days because it is too cold to sit at my desk. I am also worried that the damp will cause mould on the walls.

I would be grateful if you could send a heating engineer this week. I work from home on Tuesdays and Thursdays, so either of those days would be convenient, but I can also leave a key with my neighbour. I would also like to discuss a reduction in this month's rent to cover the extra cost of the electric heater.

I look forward to hearing from you soon.

Yours sincerely,
Daniel Brooks`,
    notes: [
      { quote: "I phoned your office the next day and left a message, but I have not yet received a reply", note: "The prompt says you already contacted the landlord once. Including that detail shows you read the whole task.", criterion: "task" },
      { quote: "I have been using a small electric heater, which is expensive to run", note: "The second bullet ('how it affects you') gets real, specific effects, not just 'it is very bad'.", criterion: "task" },
      { quote: "I would be grateful if you could send a heating engineer this week.", note: "A polite but firm request. The tone is right for someone you don't know well.", criterion: "vocabulary" },
      { quote: "so either of those days would be convenient, but I can also leave a key with my neighbour", note: "Practical details make the request easy to act on, which is what a real letter does.", criterion: "task" },
      { quote: "Yours sincerely,", note: "A formal letter that starts with the person's name ends with 'Yours sincerely'.", criterion: "coherence" },
    ],
  },
  {
    slug: "writing-mock-1-task1-academic",
    answer: `The bar chart compares how often people in one city visited public libraries in 2005 and 2020, broken down into four reasons for visiting.

Overall, the way people used libraries changed considerably. Borrowing books and using computers became much less common, while studying and attending events became more popular. As a result, borrowing was no longer the main reason for visiting by 2020.

In 2005, borrowing books was by far the most common type of visit, at nine visits per person a year. By 2020, this figure had fallen by more than half, to four. Computer use followed a similar pattern, halving from four visits to two, probably because more people had computers and internet access at home.

In contrast, the number of visits for study space doubled, from three to six, making it the most frequent reason for going to a library in 2020. Visits for events and classes also grew, from just one per person to three, although this remained a relatively small category.`,
    notes: [
      { quote: "Overall, the way people used libraries changed considerably.", note: "The overview gives the main change before any numbers, so the reader knows the story first.", criterion: "task" },
      { quote: "As a result, borrowing was no longer the main reason for visiting by 2020.", note: "A key feature comes from comparing the categories, not just describing each one.", criterion: "task" },
      { quote: "had fallen by more than half, to four", note: "Describing the size of the change ('more than half') is more useful than giving two numbers alone.", criterion: "vocabulary" },
      { quote: "In contrast, the number of visits for study space doubled", note: "The two body paragraphs group the falls and the rises, with a clear link between them.", criterion: "coherence" },
      { quote: "making it the most frequent reason for going to a library in 2020", note: "An -ing clause adds a result to the sentence without starting a new one.", criterion: "grammar" },
    ],
  },
  {
    slug: "writing-mock-1-task1-general",
    answer: `Dear Sir or Madam,

I am writing about my membership at your gym on Station Road, which I started on 1 October. I chose your gym because the sales assistant told me it was open from 6 am to 11 pm every day and that the monthly fee included unlimited group classes.

Unfortunately, several things have turned out to be different. The gym now opens at 8 am at weekends, which means I can no longer exercise before work on Saturdays. More importantly, I was charged an extra £5 for each yoga class last month, even though I was told that all classes were included. In addition, two of the five rowing machines have been out of order for over three weeks.

I would be grateful if you could refund the £20 I paid for classes and confirm in writing whether group classes are included in my membership. I would also like to know when the broken machines will be repaired. If the opening hours cannot return to what I was promised, I would like to cancel my contract without paying a fee.

I look forward to your reply.

Yours faithfully,
Priya Sharma`,
    notes: [
      { quote: "which I started on 1 October", note: "The first bullet ('when and why you joined') is answered with a real date and a real reason.", criterion: "task" },
      { quote: "More importantly, I was charged an extra £5 for each yoga class last month", note: "'More importantly' ranks the problems, which makes the letter feel organised, not like a list.", criterion: "coherence" },
      { quote: "have been out of order for over three weeks", note: "The present perfect with 'for' shows the problem started in the past and is still going on.", criterion: "grammar" },
      { quote: "If the opening hours cannot return to what I was promised, I would like to cancel my contract without paying a fee.", note: "A clear, polite next step shows exactly what the writer will do. The tone stays formal.", criterion: "vocabulary" },
      { quote: "Yours faithfully,", note: "A letter that starts 'Dear Sir or Madam' ends with 'Yours faithfully'.", criterion: "coherence" },
    ],
  },
  {
    slug: "writing-mock-1",
    answer: `Since the pandemic, working from home has become normal for millions of office workers. Although it brings some problems, I believe it is a largely positive development for both employees and society.

For employees, the most obvious benefit is the time and money saved on commuting. Someone who used to spend an hour each way on a crowded train now has ten extra hours a week for rest, exercise or family. Many people also find that they concentrate better at home, away from the noise and interruptions of an open-plan office. Parents in particular value the chance to organise their work around school hours.

There are wider benefits too. Fewer commuters means less traffic and pollution during the rush hour. Companies can also hire talented people who live far from their offices, which spreads jobs and income beyond expensive capital cities.

Nevertheless, working from home has clear disadvantages. Some workers feel lonely, and young employees in particular may miss the chance to learn by watching experienced colleagues. It can also become difficult to separate work from private life when the office is also the kitchen table. In addition, jobs such as nursing, retail and manufacturing cannot be done remotely, so the benefits are not shared equally.

However, most of these problems can be eased if companies adopt a hybrid model, in which staff spend two or three days a week in the office. This keeps the social and training benefits of the workplace while preserving much of the freedom that working from home provides.

In conclusion, despite its drawbacks, working from home is a positive change, especially when it is combined with regular time in the office.`,
    notes: [
      { quote: "Although it brings some problems, I believe it is a largely positive development for both employees and society.", note: "A clear position with a small concession. 'Largely positive' is more believable than 'completely positive'.", criterion: "task" },
      { quote: "Someone who used to spend an hour each way on a crowded train now has ten extra hours a week", note: "A concrete picture turns a general claim into something the reader can see.", criterion: "task" },
      { quote: "Fewer commuters means less traffic and pollution during the rush hour.", note: "This paragraph moves from the individual to society: a second level of argument, not just more examples.", criterion: "coherence" },
      { quote: "young employees in particular may miss the chance to learn by watching experienced colleagues", note: "Fair to the other side, with a specific group named.", criterion: "task" },
      { quote: "in which staff spend two or three days a week in the office", note: "'In which' starts a relative clause in formal writing. It sounds natural here, not forced.", criterion: "grammar" },
      { quote: "preserving much of the freedom", note: "'Preserve', 'adopt', 'hybrid': accurate, topic-specific words used without strain.", criterion: "vocabulary" },
    ],
  },
];

export const speakingModels = [
  {
    slug: "speaking-diagnostic",
    part1: [],
    part2: `I'd like to talk about a small park near the river in my city. It's only about ten minutes' walk from my flat, so I go there two or three times a week, usually in the early evening when it's cooler.

There isn't anything special about it, really. There's a path along the water, some old trees and a little café that sells tea and snacks. Most of the time I just walk along the river for half an hour, or I sit on a bench and read.

I think the main reason I enjoy it is that it helps me switch off. During the day I'm usually in front of a screen, and walking by the water clears my head. It's also one of the few places in the city where you can hear birds instead of traffic. So even though it's a very ordinary park, it's become an important part of my week.`,
    part3: [],
    notes: [
      { quote: "It's only about ten minutes' walk from my flat, so I go there two or three times a week", note: "Two bullet points (where it is, how often) are covered in one natural sentence.", criterion: "fluency" },
      { quote: "There isn't anything special about it, really.", note: "A relaxed, honest comment sounds natural and buys a second to think.", criterion: "fluency" },
      { quote: "it helps me switch off", note: "'Switch off' and 'clears my head' are everyday expressions that sound fluent.", criterion: "vocabulary" },
      { quote: "So even though it's a very ordinary park, it's become an important part of my week.", note: "A short summary to finish tells the examiner you have answered the last line of the card.", criterion: "fluency" },
    ],
  },
  {
    slug: "speaking-book",
    part1: [
      "I'm a student at the moment. I'm in my second year of a business degree, and I also work a few hours a week in a bookshop, which helps with the bills.",
      "It depends on how busy I am. If I don't have assignments, I like to sleep in on Saturday, then meet friends for lunch. Sundays are usually quieter: I catch up on reading and help my parents around the house.",
      "Definitely on paper. I spend so much of the day looking at a screen that a real book feels like a break. I also remember things better when I can see where they were on the page. For news, though, I read on my phone.",
    ],
    part2: `I'm going to talk about a book called The Long Walk, which I read when I was about sixteen. It's a true story about a man who escaped from a prison camp and walked thousands of kilometres to freedom, through forests, deserts and mountains.

I remember I found it on a shelf at my uncle's house during a summer holiday. I was bored, so I picked it up, and I honestly couldn't put it down. I finished it in three days.

What struck me most was how ordinary the people in the book were. They weren't heroes or soldiers, just tired, frightened people who kept going one day at a time. At that point in my life I was quite stressed about exams, and I used to give up easily when something felt too hard.

The book changed the way I deal with big challenges. Now, when a task looks impossible, I try to break it into small steps, the way they took the journey one day at a time. It sounds simple, but it really helped me, especially when I was preparing for university.`,
    part3: [
      "I think the main reason is time. When people start working and have families, reading a book feels like a luxury, and it's easier to watch something short on a phone. Some adults were also made to read books they didn't enjoy at school, so they never really saw reading as a pleasure.",
      "To some extent, yes. Classic novels teach children about history and about how language can be used, and they're part of a shared culture. But I don't think schools should only use classics. If every book feels old and difficult, children may decide reading is boring. A mix of classic and modern books is probably the best approach.",
      "I don't think they will disappear completely, at least not in my lifetime. E-books are convenient, but lots of people still enjoy holding a real book, and printed books are popular as gifts. What might happen is that printed books become a bit more of a special item, a bit like vinyl records today.",
    ],
    notes: [
      { quote: "It depends on how busy I am.", note: "A natural opener for Part 1. Then give a real answer straight away, as this answer does.", criterion: "fluency" },
      { quote: "I honestly couldn't put it down", note: "An idiom used naturally, in the right place. One or two like this are enough.", criterion: "vocabulary" },
      { quote: "What struck me most was how ordinary the people in the book were.", note: "A 'What … was …' sentence gives emphasis and shows grammatical range.", criterion: "grammar" },
      { quote: "I used to give up easily", note: "'Used to' contrasts past and present, which this cue card needs ('how it influenced you').", criterion: "grammar" },
      { quote: "To some extent, yes.", note: "Part 3 answers give a view, a reason, then the other side: they discuss, not just answer.", criterion: "fluency" },
      { quote: "a bit like vinyl records today", note: "A comparison makes an abstract prediction easy to understand.", criterion: "vocabulary" },
    ],
  },
  {
    slug: "speaking-helpful-person",
    part1: [
      "I'm from a medium-sized town in the north of the country. It's not famous for anything in particular, but it's surrounded by hills, so it's quite green.",
      "Probably the people. It's small enough that you keep bumping into people you know, and everyone is quite relaxed. I also like that you can walk almost everywhere.",
      "Now and then. We don't have a lot in common, but if someone needs help carrying shopping or wants us to keep an eye on their house while they're away, we're happy to do it. It's nice to know they'd do the same for us.",
    ],
    part2: `I'd like to talk about my maths teacher in my final year of school, Mrs Okoro. This was about four years ago, when I was preparing for my final exams.

At the time I was really struggling with maths. I'd failed two practice tests, and I'd more or less decided I wasn't a "maths person". I was thinking about choosing a different course at university just to avoid it.

Mrs Okoro noticed I'd gone quiet in class, and one day she asked me to stay behind. Instead of telling me to work harder, she asked me to explain how I'd answered one of the questions. It turned out I understood most of it; I was just panicking and making careless mistakes. After that, she gave up two lunch breaks a week to go through past papers with me, and she taught me to check my answers in a very systematic way.

Her help mattered so much because it changed how I saw myself. I ended up getting a good grade, and I did choose the course I wanted. More than that, I learned that when I find something hard, it doesn't mean I'm not capable; it usually means I need a better method.`,
    part3: [
      "Partly it's personality: some people simply notice when others are struggling. But I think upbringing matters a lot. If you grew up seeing your parents help neighbours, it feels normal. Time is a factor too; people who are under a lot of pressure may want to help but feel they can't.",
      "I think it should be encouraged at school, but in a practical way rather than through lectures. For example, older students could help younger ones with reading, or classes could do a project for a local charity. That way children see the results of helping instead of just being told it's good.",
      "In some ways it's made people more helpful. You can raise money for a stranger online in minutes, and local groups on social media help people find lost pets or borrow tools. On the other hand, people spend less time talking face to face, so they may not notice the elderly neighbour who needs help.",
    ],
    notes: [
      { quote: "you keep bumping into people you know", note: "'Bump into' (meet by chance) is a natural phrasal verb for everyday talk.", criterion: "vocabulary" },
      { quote: "I'd failed two practice tests, and I'd more or less decided", note: "The past perfect shows what had already happened before the main story.", criterion: "grammar" },
      { quote: "It turned out I understood most of it; I was just panicking", note: "'It turned out' moves a story forward smoothly.", criterion: "fluency" },
      { quote: "Her help mattered so much because it changed how I saw myself.", note: "The last line of the cue card ('why it was important') gets a clear, direct answer.", criterion: "fluency" },
      { quote: "Partly it's personality", note: "'Partly … But … Time is a factor too': three reasons, each signposted, without sounding memorised.", criterion: "fluency" },
    ],
  },
  {
    slug: "speaking-journey",
    part1: [
      "I usually take the bus. It takes about forty minutes, which is a bit long, but I use the time to listen to podcasts or finish reading for class.",
      "It depends on the kind of journey. I quite enjoy long train trips, because you can look out of the window and relax. Long car journeys are a different story; I get bored and stiff after a couple of hours.",
      "In cities, I'd say buses and motorbikes, because they're cheap and they can get through traffic. Between cities, a lot of people take coaches, although more people are flying now that tickets have become cheaper.",
    ],
    part2: `I'm going to describe a trip I took to the coast with two of my closest friends, just after we finished school. We'd been talking about it for months, so it felt like a kind of celebration.

We travelled by train, which took about six hours. We could have taken a coach, which would have been cheaper, but we wanted to see the countryside, and the train goes along a valley with rivers and small villages. We brought loads of snacks, played cards and talked the whole way.

When we got there, we stayed in a small guesthouse near the beach for four days. We didn't do anything special: we swam, walked along the cliffs and ate a lot of fresh fish.

I think I remember it so well because it was the first time I'd travelled without my family. We had to plan everything ourselves, from buying the tickets to finding somewhere to eat, and we made a few mistakes, like missing a train on the way home. But that made it feel like a real adventure. Also, soon after that trip we all went to different universities, so it was a kind of goodbye.`,
    part3: [
      "I think it's mostly curiosity. People want to see things they've only seen in pictures, try different food and see how others live. It's also a break from routine. When you're somewhere new, you notice everything, so time feels slower and fuller.",
      "It's grown a lot. Twenty years ago most visitors were from nearby countries, but now you see tourists from all over the world, partly because of cheap flights and social media. That's been good for jobs, especially in hotels and restaurants, but some popular areas have become very crowded and more expensive for local people.",
      "In some places I think they should. If too many people visit a small town or an old site, it can be damaged, and local people may not be able to afford to live there. Limits don't have to mean banning visitors; they could mean booking systems or higher prices in peak season. That way tourism still brings money without destroying the place.",
    ],
    notes: [
      { quote: "Long car journeys are a different story", note: "An easy way to contrast two things in speech without saying 'on the other hand' every time.", criterion: "fluency" },
      { quote: "We could have taken a coach, which would have been cheaper", note: "'Could have' and 'would have' talk about a choice that didn't happen: high-level grammar, used naturally.", criterion: "grammar" },
      { quote: "it was the first time I'd travelled without my family", note: "'The first time' is followed by the past perfect: a common, accurate pattern.", criterion: "grammar" },
      { quote: "That's been good for jobs, especially in hotels and restaurants, but some popular areas have become very crowded", note: "A balanced Part 3 answer: the benefit, an example, then the cost.", criterion: "fluency" },
      { quote: "booking systems or higher prices in peak season", note: "Concrete suggestions make an abstract answer convincing.", criterion: "vocabulary" },
    ],
  },
  {
    slug: "speaking-skill",
    part1: [
      "Yes, I do, although I'm not very adventurous. I can make a few simple dishes really well, like rice with vegetables or soup, and I usually cook for my family on Sundays.",
      "I loved drawing. I spent hours copying pictures from comic books, and I was quite proud when a teacher put one of mine on the classroom wall. I don't draw much now, which is a shame.",
      "It depends on what I'm learning. For things that need concentration, like grammar or maths, I prefer working alone. But for anything practical, like a sport or a language, learning with others is more motivating, and you learn from their mistakes too.",
    ],
    part2: `A skill I'd really like to learn is how to swim properly. I can stay afloat and do a sort of slow breaststroke, but I've never learned to swim well, and I always feel a bit nervous in deep water.

I think the best way to learn would be to take lessons with a qualified coach at a local pool. There are adult classes in the evenings near where I live, and I like the idea of learning in a small group, because I'd feel less embarrassed if other beginners were there too.

It would probably be harder than it sounds. The technique itself isn't complicated, but breathing at the right moment is difficult when you're anxious. I'd also need to practise regularly, at least twice a week, which isn't easy with my timetable.

The main reason I want to learn is safety. I often go to the beach in summer, and I hate the feeling of not being in control in the sea. Besides, swimming is great exercise and easy on your joints, so it's something I could keep doing for the rest of my life.`,
    part3: [
      "I'd say being able to learn quickly is the most important skill, because jobs are changing so fast. Beyond that, communication skills matter a lot, both speaking and writing clearly. And basic money skills, like making a budget, are surprisingly rare among young people.",
      "It really depends on the skill. The internet is fantastic for information, and you can learn almost anything for free. But a teacher can see what you're doing wrong and correct it straight away, which a video can't do. So for practical skills, I think a teacher is better, at least at the beginning.",
      "In some ways, yes. Older people may have less free time and less confidence, and some skills, like learning a language's pronunciation, are easier when you're young. But older learners usually have more patience and better study habits, so they can make very good progress if they're motivated.",
    ],
    notes: [
      { quote: "I can stay afloat and do a sort of slow breaststroke", note: "Topic words ('afloat', 'breaststroke', 'technique') show range without sounding learned by heart.", criterion: "vocabulary" },
      { quote: "I'd feel less embarrassed if other beginners were there too", note: "A second conditional for an imagined situation fits a 'would like to' cue card exactly.", criterion: "grammar" },
      { quote: "It would probably be harder than it sounds.", note: "A short sentence that introduces the bullet point about difficulty, then explains it.", criterion: "fluency" },
      { quote: "Besides, swimming is great exercise and easy on your joints", note: "'Besides' adds an extra reason in a conversational way.", criterion: "fluency" },
      { quote: "It really depends on the skill.", note: "Then the answer shows what it depends on: both sides, then a clear conclusion.", criterion: "fluency" },
    ],
  },
  {
    slug: "speaking-mock-1",
    part1: [
      "My full name is Samira Hassan, but most people just call me Sam.",
      "I live in an apartment with my parents and my younger brother. It's on the fourth floor, so it's quite bright, though it can be noisy because it's on a main road.",
      "It depends on the holiday. For the big ones, my whole family usually gets together at my grandparents' house and we cook a huge meal. For shorter holidays, I tend to relax at home or go out with friends.",
    ],
    part2: `I'd like to talk about my cousin's wedding, which took place last spring. It was held in a garden just outside the city, by a lake, and there must have been around two hundred guests: family, old school friends, neighbours and colleagues.

The day started quite formally with the ceremony, but after that the atmosphere became very relaxed. There was a long lunch under big white tents, and then music and dancing that went on until late at night. My aunt had also asked each table to prepare a short surprise for the couple, so there were songs, speeches and even a funny video about how they met.

I enjoyed it for a few reasons. First, I hadn't seen some of my relatives for years, so it felt like a big reunion. Second, everything felt very personal; instead of an expensive hotel, the couple had organised a lot of it themselves, with help from friends. And finally, I was asked to give a short speech. I was terrified beforehand, but people laughed in the right places, and afterwards my cousin said it was the best part of the day, which meant a lot to me.`,
    part3: [
      "I think they give people a sense of belonging. When you follow the same customs as your parents and grandparents, you feel connected to them and to your community. They also give families a reason to come together, which is harder now that so many people live far from home.",
      "They've changed quite a lot. In my grandparents' time, weddings were usually at home, and the whole neighbourhood helped. Now many couples hire a venue and a planner, and weddings are often smaller but more expensive. Social media has had an effect too; people want everything to look perfect in photos.",
      "Sometimes, yes. Some families borrow money or spend their savings because they feel they have to impress others. I think that's a mistake, because the debt can last much longer than the party. On the other hand, a celebration is a rare chance to bring everyone together, so I understand why people want to make it special.",
    ],
    notes: [
      { quote: "there must have been around two hundred guests", note: "'Must have been' guesses about the past: accurate and natural in a story.", criterion: "grammar" },
      { quote: "The day started quite formally with the ceremony, but after that the atmosphere became very relaxed.", note: "The story moves through time, so the examiner can follow it easily.", criterion: "fluency" },
      { quote: "I enjoyed it for a few reasons. First,", note: "The last part of the cue card gets its own signposted section, with three short reasons.", criterion: "fluency" },
      { quote: "they give people a sense of belonging", note: "'A sense of belonging' is the precise phrase for this idea.", criterion: "vocabulary" },
      { quote: "because the debt can last much longer than the party", note: "A memorable reason makes the opinion clear before the answer turns to the other side.", criterion: "fluency" },
    ],
  },
];
