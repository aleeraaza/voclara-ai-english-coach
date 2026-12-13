// Original reading passages written for this app (not taken from any IELTS paper).
// Each question's `proof` must appear word for word in the passage: build-seed.mjs checks it.

// Headings for mock Passage 2 (paragraphs A–F; two are extra).
const MOCK_P2_HEADINGS = ["Practical problems with a simple idea", "The history of the school day", "A hidden cost to learning and health", "Different views on the way forward", "A body clock that moves", "Why teenagers prefer screens", "Evidence from a change of timetable", "Too little time in bed"];

// Headings for the General Training markets passage (paragraphs A–E; two are extra).
const GT_MARKET_HEADINGS = ["Why sellers choose markets", "A decline in the face of competition", "Making markets open to everyone", "Problems for traders and shoppers", "A comeback with a social side", "How supermarkets set their prices", "The best foods to buy at a market"];

export const reading = [
  {
    slug: "reading-diagnostic",
    purpose: "diagnostic",
    title: "Forecasting the Monsoon",
    difficulty: "medium",
    time: 8 * 60,
    passage: `For farmers across South Asia, the arrival date of the summer monsoon matters more than almost any other number in the calendar. Rain that comes two weeks late can ruin a rice nursery, while rain that comes early can wash away freshly prepared fields. Accurate forecasts therefore have a direct value that can be counted in harvests.

Early forecasters relied on simple relationships between the monsoon and conditions far away, such as snow cover in the Himalayas during the preceding winter. These rules worked in some years and failed badly in others. Modern forecasting centres instead run computer models that simulate the atmosphere and the ocean together, because the temperature of the sea surface strongly shapes where clouds form.

Even the best models struggle with one problem: the monsoon does not arrive as a single smooth wave. It advances in bursts, pauses for days at a time and sometimes retreats before pushing forward again. These pauses, known as breaks, are difficult to predict more than a week ahead.

To make forecasts more useful, several agencies now issue them as probabilities rather than single dates. A farmer may be told that there is a seventy per cent chance of good rain in the next ten days. Researchers who interviewed farmers found that many preferred this format once it had been explained to them, although older farmers were more likely to ignore forecasts entirely.`,
    questions: [
      { type: "tfng", prompt: "Late monsoon rain can damage young rice plants.", answer: ["TRUE"], tag: "reading_tfng",
        proof: "Rain that comes two weeks late can ruin a rice nursery", explanation: "The passage says late rain can ruin a rice nursery, which is where young rice plants grow.",
        ur: "Nursery ka matlab chhote paudhon ki jagah hai, is liye jawab TRUE hai." },
      { type: "tfng", prompt: "Rules based on Himalayan snow cover were always unreliable.", answer: ["FALSE"], tag: "reading_tfng",
        proof: "These rules worked in some years and failed badly in others.", explanation: "They worked in some years, so 'always unreliable' contradicts the passage.",
        trap: "The word 'failed' tempts you to choose TRUE, but 'always' is too strong." },
      { type: "mcq", prompt: "Why do modern models include the ocean?", options: ["Because ships provide most weather data", "Because sea temperature affects where clouds form", "Because the monsoon begins over the sea every year", "Because ocean data is cheaper to collect"],
        answer: ["B"], tag: "reading_mcq", proof: "because the temperature of the sea surface strongly shapes where clouds form",
        explanation: "The passage links sea surface temperature to where clouds form." },
      { type: "gap", prompt: "Periods when the monsoon stops advancing for several days are called ______.", limit: 1, answer: ["breaks"], tag: "reading_sentence_completion",
        proof: "These pauses, known as breaks, are difficult to predict more than a week ahead.", explanation: "The passage names the pauses 'breaks'." },
      { type: "tfng", prompt: "Older farmers were more likely than younger farmers to prefer probability forecasts.", answer: ["FALSE"], tag: "reading_tfng",
        proof: "although older farmers were more likely to ignore forecasts entirely", explanation: "Older farmers were more likely to ignore forecasts, not to prefer them.",
        trap: "'Older farmers were more likely' matches the question's words, but the rest of the sentence says the opposite." },
    ],
  },
  {
    slug: "reading-rooftop-farms",
    purpose: "practice",
    free: true,
    title: "Farms Above the Streets",
    difficulty: "easy",
    time: 20 * 60,
    tags: ["reading_tfng", "reading_matching_headings", "reading_sentence_completion"],
    passage: `A. In many crowded cities, the flat roofs of factories, schools and apartment blocks are among the largest unused spaces available. Over the past two decades, a growing number of groups have started to grow vegetables on them. Supporters argue that rooftop farms shorten the distance between farm and plate, cool the buildings below and give city children a chance to see where food comes from.

B. The practical challenges are considerable. Soil is heavy, especially when wet, and many older roofs were never designed to carry it. Before planting begins, an engineer usually has to confirm that the structure is strong enough. Some projects avoid soil altogether and grow plants in shallow trays of water enriched with nutrients, a method that weighs far less.

C. Water itself is a second difficulty. Rooftops are exposed to strong sun and wind, so plants dry out quickly. Successful farms often collect rainwater from the roof surface and store it in tanks, which reduces their dependence on the city supply. In hot climates, light shade cloth is stretched over the beds during the afternoon.

D. The financial picture is mixed. A small number of commercial rooftop farms sell salad leaves and herbs to restaurants at high prices and claim to make a profit. Most projects, however, depend on grants or volunteers, and their organisers describe them as community or education projects rather than businesses.

E. Researchers have also measured the effect of planted roofs on the buildings below. In one study, the top-floor rooms of a planted building stayed noticeably cooler on summer afternoons than similar rooms beneath a bare roof. The plants and soil absorb some of the sun's heat and release moisture into the air, a process that cools the surface.`,
    questions: [
      { type: "heading", prompt: "Choose the best heading for paragraph B.", options: ["The weight problem", "Selling to restaurants", "Keeping roofs cool", "Why cities have space"], answer: ["A"], tag: "reading_matching_headings",
        proof: "Soil is heavy, especially when wet, and many older roofs were never designed to carry it.", explanation: "Paragraph B is about how heavy soil is and whether roofs can carry it." },
      { type: "heading", prompt: "Choose the best heading for paragraph D.", options: ["Rain as a resource", "Profit is the exception", "Engineering checks", "Measuring temperature"], answer: ["B"], tag: "reading_matching_headings",
        proof: "Most projects, however, depend on grants or volunteers", explanation: "Only a small number make a profit; most depend on grants or volunteers.",
        trap: "The first sentence mentions profit, but the paragraph's main idea is that most farms are not businesses." },
      { type: "tfng", prompt: "Every rooftop farm must be checked by an engineer by law.", answer: ["NOT GIVEN"], tag: "reading_tfng",
        proof: "an engineer usually has to confirm that the structure is strong enough", explanation: "The passage says an engineer 'usually' checks, but says nothing about a law.",
        ur: "Passage mein qanoon (law) ka zikr nahi, is liye NOT GIVEN.", trap: "Don't confuse 'usually' with a legal requirement." },
      { type: "tfng", prompt: "Growing plants in water trays is lighter than using soil.", answer: ["TRUE"], tag: "reading_tfng",
        proof: "a method that weighs far less", explanation: "Water trays are described as a method that weighs far less." },
      { type: "gap", prompt: "Many farms store collected ______ in tanks.", limit: 1, answer: ["rainwater", "rain water"], tag: "reading_sentence_completion",
        proof: "Successful farms often collect rainwater from the roof surface and store it in tanks", explanation: "Rainwater from the roof is stored in tanks." },
      { type: "gap", prompt: "In hot places, ______ is used to protect the beds in the afternoon.", limit: 2, answer: ["shade cloth", "light shade cloth"], tag: "reading_sentence_completion",
        proof: "light shade cloth is stretched over the beds during the afternoon", explanation: "Shade cloth is stretched over the beds." },
      { type: "tfng", prompt: "Commercial rooftop farms mainly sell root vegetables.", answer: ["FALSE"], tag: "reading_tfng",
        proof: "sell salad leaves and herbs to restaurants", explanation: "They sell salad leaves and herbs, not root vegetables." },
      { type: "mcq", prompt: "According to paragraph E, planted roofs cool buildings partly because plants", options: ["block all sunlight", "release moisture into the air", "are watered with cold water", "reflect heat back to the sky"], answer: ["B"], tag: "reading_mcq",
        proof: "release moisture into the air, a process that cools the surface", explanation: "Releasing moisture cools the surface." },
    ],
  },
  {
    slug: "reading-bicycle-history",
    purpose: "practice",
    free: true,
    title: "The Slow Invention of the Bicycle",
    difficulty: "medium",
    time: 20 * 60,
    tags: ["reading_tfng", "reading_mcq", "reading_scanning_detail"],
    passage: `The bicycle looks like a simple machine, yet it took most of the nineteenth century to reach the form we recognise today. The earliest two-wheeled machines, built in Europe in the 1810s, had no pedals at all. Riders sat on a wooden frame and pushed themselves along with their feet, rather like a child on a scooter. These machines were briefly fashionable among wealthy young men, but they were heavy, and some towns banned them from pavements after complaints from pedestrians.

Pedals arrived several decades later, attached directly to the front wheel. Because one turn of the pedals produced one turn of the wheel, the only way to go faster was to make the front wheel bigger. This led to the famous high-wheeled designs of the 1870s, whose front wheels could be taller than a person. They were fast on good roads but dangerous: a rider who hit a stone could be thrown forward over the handlebars.

The breakthrough came in the 1880s with the so-called safety bicycle. It had two wheels of similar size and a chain that connected the pedals to the rear wheel. Gearing allowed a small wheel to travel as far as a large one, so riders could sit closer to the ground. Shortly afterwards, air-filled tyres replaced solid rubber ones and made riding far more comfortable on rough streets.

The social effects were significant. Bicycles were cheaper than horses and needed no stable, so working people could travel further to find jobs. Women's cycling clubs appeared in several countries, and some historians argue that the bicycle encouraged changes in women's clothing, since long heavy skirts were impractical on a bicycle.`,
    questions: [
      { type: "tfng", prompt: "The first two-wheeled machines were moved by pushing the feet against the ground.", answer: ["TRUE"], tag: "reading_tfng",
        proof: "pushed themselves along with their feet", explanation: "Riders pushed themselves along with their feet." },
      { type: "tfng", prompt: "The early machines were popular with all social classes.", answer: ["FALSE"], tag: "reading_tfng",
        proof: "These machines were briefly fashionable among wealthy young men", explanation: "They were fashionable among wealthy young men, not all classes." },
      { type: "gap", prompt: "Some towns banned the early machines from ______.", limit: 1, answer: ["pavements"], tag: "reading_scanning_detail",
        proof: "some towns banned them from pavements", explanation: "They were banned from pavements." },
      { type: "mcq", prompt: "Why did front wheels become very large?", options: ["To carry heavier riders", "Because pedals turned the wheel directly", "To make the bicycle safer", "Because roads were very rough"], answer: ["B"], tag: "reading_mcq",
        proof: "Because one turn of the pedals produced one turn of the wheel, the only way to go faster was to make the front wheel bigger.", explanation: "With pedals on the wheel, a bigger wheel was the only way to go faster." },
      { type: "mcq", prompt: "What was the main danger of high-wheeled bicycles?", options: ["They broke easily", "They were too slow", "Riders could be thrown forward", "They could not be used on roads"], answer: ["C"], tag: "reading_mcq",
        proof: "a rider who hit a stone could be thrown forward over the handlebars", explanation: "Hitting a stone could throw the rider forward." },
      { type: "gap", prompt: "The safety bicycle used a ______ to drive the rear wheel.", limit: 1, answer: ["chain"], tag: "reading_scanning_detail",
        proof: "a chain that connected the pedals to the rear wheel", explanation: "A chain connected the pedals to the rear wheel." },
      { type: "tfng", prompt: "Air-filled tyres were invented before the safety bicycle.", answer: ["FALSE"], tag: "reading_tfng",
        proof: "Shortly afterwards, air-filled tyres replaced solid rubber ones", explanation: "They came 'shortly afterwards', so after the safety bicycle.",
        trap: "Order words like 'afterwards' decide TRUE/FALSE questions about time." },
      { type: "tfng", prompt: "Women's cycling clubs were larger than men's clubs.", answer: ["NOT GIVEN"], tag: "reading_tfng",
        proof: "Women's cycling clubs appeared in several countries", explanation: "The passage never compares the size of women's and men's clubs." },
    ],
  },
  {
    slug: "reading-sleep-memory",
    purpose: "practice",
    title: "Sleep and the Learning Brain",
    difficulty: "medium",
    time: 20 * 60,
    tags: ["reading_tfng", "reading_matching_headings", "reading_mcq"],
    passage: `A. Students preparing for exams often sacrifice sleep to gain extra hours of study. Research on memory suggests that this trade may be a poor one. Sleep appears to play an active role in turning new experiences into lasting memories, a process scientists call consolidation.

B. In a typical experiment, volunteers learn a list of word pairs in the evening. Half of them sleep normally, while the other half stay awake through the night under supervision. Both groups are tested after a second night of normal sleep, so that tiredness does not affect the results. Those who slept after learning usually remember noticeably more.

C. Not all stages of sleep seem to contribute equally. Deep sleep, which is more common early in the night, has been linked to memory for facts and events. Lighter sleep with rapid eye movement, which becomes longer towards morning, may be more important for skills and for connecting ideas in new ways. This could mean that cutting sleep short in the early morning removes a particular kind of benefit.

D. Short daytime naps can also help. In several studies, a nap of under an hour after a learning session improved later recall compared with a period of quiet rest. However, naps taken late in the afternoon can make it harder to fall asleep at night, so researchers usually recommend them earlier in the day.

E. None of this means that sleep can replace study. Material that was never properly learned cannot be strengthened overnight. The practical lesson is rather that regular sleep allows the effort spent studying to produce a greater and more durable result.`,
    questions: [
      { type: "heading", prompt: "Choose the best heading for paragraph B.", options: ["How the evidence is collected", "Different stages of sleep", "The value of naps", "Limits of the research"], answer: ["A"], tag: "reading_matching_headings",
        proof: "In a typical experiment, volunteers learn a list of word pairs in the evening.", explanation: "Paragraph B describes how experiments are carried out." },
      { type: "heading", prompt: "Choose the best heading for paragraph E.", options: ["Sleep as a shortcut", "Sleep makes study count", "Morning is best", "Why students sleep less"], answer: ["B"], tag: "reading_matching_headings",
        proof: "regular sleep allows the effort spent studying to produce a greater and more durable result", explanation: "The conclusion is that sleep makes study effort more effective.",
        trap: "'Sleep as a shortcut' is the idea the paragraph rejects." },
      { type: "tfng", prompt: "In the experiments, both groups are tested after a night of normal sleep.", answer: ["TRUE"], tag: "reading_tfng",
        proof: "Both groups are tested after a second night of normal sleep", explanation: "Testing happens after a second night of normal sleep for both groups." },
      { type: "tfng", prompt: "Deep sleep is more common in the second half of the night.", answer: ["FALSE"], tag: "reading_tfng",
        proof: "Deep sleep, which is more common early in the night", explanation: "Deep sleep is more common early in the night." },
      { type: "mcq", prompt: "Rapid eye movement sleep may be especially important for", options: ["remembering dates", "learning skills", "falling asleep", "physical growth"], answer: ["B"], tag: "reading_mcq",
        proof: "may be more important for skills and for connecting ideas in new ways", explanation: "It may matter more for skills and connecting ideas." },
      { type: "tfng", prompt: "Naps longer than one hour are harmful to memory.", answer: ["NOT GIVEN"], tag: "reading_tfng",
        proof: "a nap of under an hour after a learning session improved later recall", explanation: "The passage only discusses naps under an hour; longer naps are not mentioned." },
      { type: "mcq", prompt: "Why do researchers suggest napping earlier in the day?", options: ["Memory is stronger in the morning", "Late naps can disturb night-time sleep", "Afternoon naps are too short", "People study more in the evening"], answer: ["B"], tag: "reading_mcq",
        proof: "naps taken late in the afternoon can make it harder to fall asleep at night", explanation: "Late naps make it harder to fall asleep at night." },
      { type: "tfng", prompt: "Sleep can strengthen material that was never learned properly.", answer: ["FALSE"], tag: "reading_tfng",
        proof: "Material that was never properly learned cannot be strengthened overnight.", explanation: "The passage says it cannot." },
    ],
  },
  {
    slug: "reading-locust-swarms",
    purpose: "practice",
    title: "When Grasshoppers Gather",
    difficulty: "hard",
    time: 20 * 60,
    tags: ["reading_tfng", "reading_sentence_completion", "reading_mcq"],
    passage: `Most of the time, the desert locust is a solitary insect. It lives alone, avoids others of its kind and is coloured to blend in with dry vegetation. Yet under certain conditions the same species changes dramatically. Its colour shifts to bright yellow and black, it becomes strongly attracted to other locusts, and huge groups form that can travel hundreds of kilometres.

The trigger for this change is crowding. After heavy rains in desert regions, plants grow quickly and locusts breed in large numbers. When the rain stops and vegetation dries out, the insects are forced into the remaining green patches. Repeated contact with other locusts, particularly touching of the back legs, starts the transformation within a few hours.

A swarm can contain many millions of insects, and each adult can eat roughly its own weight in fresh food every day. Farmers in affected regions may lose an entire season's crop in a short time. Because swarms cross national borders, control requires cooperation between countries, and international organisations publish regular warnings based on rainfall and field reports.

Control methods have changed over time. Large-scale spraying of chemical pesticides was once the main response, but it can harm other wildlife and people. Increasingly, teams try to find and treat young locusts before they can fly, when they are concentrated in smaller areas. Some programmes also use a naturally occurring fungus that kills locusts but appears to have little effect on other insects, although it acts more slowly than chemical sprays.`,
    questions: [
      { type: "tfng", prompt: "Solitary locusts are coloured to match their surroundings.", answer: ["TRUE"], tag: "reading_tfng",
        proof: "is coloured to blend in with dry vegetation", explanation: "They blend in with dry vegetation." },
      { type: "gap", prompt: "The change to swarming behaviour is triggered by ______.", limit: 1, answer: ["crowding"], tag: "reading_sentence_completion",
        proof: "The trigger for this change is crowding.", explanation: "Crowding triggers the change." },
      { type: "gap", prompt: "Contact with other locusts' ______ starts the transformation.", limit: 2, answer: ["back legs"], tag: "reading_sentence_completion",
        proof: "particularly touching of the back legs", explanation: "Touching of the back legs starts it." },
      { type: "tfng", prompt: "The transformation takes several weeks to begin.", answer: ["FALSE"], tag: "reading_tfng",
        proof: "starts the transformation within a few hours", explanation: "It starts within a few hours." },
      { type: "tfng", prompt: "An adult locust eats about its own weight in food daily.", answer: ["TRUE"], tag: "reading_tfng",
        proof: "each adult can eat roughly its own weight in fresh food every day", explanation: "Roughly its own weight every day." },
      { type: "mcq", prompt: "Why do countries need to cooperate on locust control?", options: ["Pesticides are expensive", "Swarms move across borders", "Only some countries have experts", "Rain falls in many countries"], answer: ["B"], tag: "reading_mcq",
        proof: "Because swarms cross national borders, control requires cooperation between countries", explanation: "Swarms cross borders, so countries must cooperate." },
      { type: "mcq", prompt: "What is a disadvantage of the fungus method?", options: ["It harms other insects", "It is slower than chemicals", "It only works on adults", "It must be imported"], answer: ["B"], tag: "reading_mcq",
        proof: "although it acts more slowly than chemical sprays", explanation: "It acts more slowly than chemical sprays.",
        trap: "Option A is the opposite of what the passage says about other insects." },
      { type: "tfng", prompt: "Chemical spraying has now been banned in all affected countries.", answer: ["NOT GIVEN"], tag: "reading_tfng",
        proof: "Large-scale spraying of chemical pesticides was once the main response", explanation: "The passage says spraying was once the main response; it never mentions a ban." },
    ],
  },
  {
    slug: "reading-mock-1",
    purpose: "mock",
    title: "Mock Reading Passage 1: The Return of the Stepwell",
    difficulty: "medium",
    time: 20 * 60,
    passage: `For centuries, communities in dry parts of western India built stepwells: deep stone structures in which long flights of steps lead down to water. Unlike an ordinary well, where water is lifted with a rope and bucket, a stepwell allowed people to walk down to the water level, which rose and fell with the seasons. Many were decorated with carved columns and served as cool meeting places during hot summers.

During the colonial period and after, many stepwells were abandoned. Piped water and pumps made them seem unnecessary, and some were filled with rubbish or used as dumping grounds. Officials at the time sometimes regarded open water as a health risk, and a number of stepwells were deliberately closed.

In recent years, interest in these structures has returned for two reasons. The first is heritage: architects and historians have documented hundreds of stepwells and argue that they represent a sophisticated tradition of design. The second is water security. As groundwater levels fall in many regions, planners are re-examining traditional systems that captured rainwater and allowed it to soak into the ground.

Restoring a stepwell is rarely simple. Silt and waste must be removed by hand, since heavy machinery can damage the stone. Damaged carvings require specialist craftspeople, and the surrounding area must be changed so that rainwater can once again flow towards the well. Supporters argue that the most successful projects involve local residents from the start, because a restored stepwell that nobody uses will soon decline again.

Critics point out that a single stepwell cannot supply a modern town. They see restoration mainly as a way to raise awareness of water conservation rather than as a practical source of supply. Even so, in some villages restored stepwells have become reliable sources of water for gardens and livestock during the dry months.`,
    questions: [
      { type: "mcq", prompt: "How was a stepwell different from an ordinary well?", options: ["It was always decorated", "People could walk down to the water", "It never ran dry", "It was used only in summer"], answer: ["B"], tag: "reading_mcq",
        proof: "a stepwell allowed people to walk down to the water level", explanation: "People walked down to the water level." },
      { type: "tfng", prompt: "Stepwells were also used as places to meet.", answer: ["TRUE"], tag: "reading_tfng",
        proof: "served as cool meeting places during hot summers", explanation: "They served as cool meeting places." },
      { type: "tfng", prompt: "All stepwells were abandoned because their water became unsafe.", answer: ["FALSE"], tag: "reading_tfng",
        proof: "Piped water and pumps made them seem unnecessary", explanation: "Piped water and pumps were a main reason; the passage doesn't say all became unsafe." },
      { type: "gap", prompt: "Some stepwells were used as ______.", limit: 2, answer: ["dumping grounds"], tag: "reading_sentence_completion",
        proof: "used as dumping grounds", explanation: "They were used as dumping grounds." },
      { type: "mcq", prompt: "Which TWO reasons explain renewed interest? Choose the one that lists both.", options: ["Tourism and trade", "Heritage and water security", "Health and education", "Religion and farming"], answer: ["B"], tag: "reading_mcq",
        proof: "The first is heritage", explanation: "The reasons are heritage and water security." },
      { type: "gap", prompt: "Silt is removed by hand because ______ can damage the stone.", limit: 2, answer: ["heavy machinery", "machinery"], tag: "reading_sentence_completion",
        proof: "since heavy machinery can damage the stone", explanation: "Heavy machinery can damage the stone." },
      { type: "tfng", prompt: "Supporters believe local people should be involved early in restoration.", answer: ["TRUE"], tag: "reading_tfng",
        proof: "the most successful projects involve local residents from the start", explanation: "Successful projects involve residents from the start." },
      { type: "tfng", prompt: "Restoring a stepwell is usually cheaper than drilling a new well.", answer: ["NOT GIVEN"], tag: "reading_tfng",
        proof: "Restoring a stepwell is rarely simple.", explanation: "Cost compared with new wells is never discussed." },
      { type: "mcq", prompt: "What do critics think restoration mainly achieves?", options: ["It supplies whole towns", "It raises awareness of conservation", "It attracts investment", "It lowers groundwater"], answer: ["B"], tag: "reading_mcq",
        proof: "a way to raise awareness of water conservation", explanation: "Critics see it mainly as raising awareness." },
      { type: "gap", prompt: "In some villages, restored stepwells supply water for gardens and ______.", limit: 1, answer: ["livestock"], tag: "reading_scanning_detail",
        proof: "reliable sources of water for gardens and livestock", explanation: "Gardens and livestock." },
    ],
  },
  {
    slug: "reading-mock-1-p2",
    purpose: "mock",
    title: "Mock Reading Passage 2: Why Teenagers Sleep Late",
    difficulty: "medium",
    time: 20 * 60,
    tags: ["reading_matching_headings", "reading_matching_features", "reading_summary_completion"],
    passage: `A. For generations, parents have complained that teenagers stay up late and are impossible to wake in the morning. Many have assumed this is simply a matter of habit or laziness. Research over the past three decades, however, suggests that the change has a biological basis. During adolescence, the body begins to release melatonin, the hormone that makes us feel sleepy, around two hours later in the evening than it did in childhood. As a result, a typical sixteen-year-old may not feel tired until after eleven at night.

B. This shift would cause few problems if teenagers could simply sleep later. Most of them, however, need between eight and ten hours of sleep a night, and school timetables rarely allow this. In many countries, classes begin before eight o'clock, and students who travel long distances may need to leave home before seven. Surveys regularly find that a majority of secondary school students sleep less than eight hours on school nights.

C. The effects of this shortfall go beyond tiredness. Sleep plays an important part in forming memories, so students who sleep too little may remember less of what they learned the day before. Lack of sleep has also been linked to low mood, weaker concentration and a higher risk of accidents among young drivers. Some researchers believe it may also contribute to weight gain, since tired people tend to choose food that is high in sugar.

D. A number of school districts have experimented with later start times. One of the best-known studies followed several schools that moved the start of the school day from around 7.30 to 8.30. Over the following two years, students slept an average of 43 minutes more each night, attendance improved and the number of students falling asleep in class dropped noticeably. Test results rose slightly, though the researchers were careful to say that other factors may have played a part.

E. Changing start times is not without difficulties, however. Later finishing times can clash with sports training, part-time jobs and family routines. Bus companies that serve several schools may need to change their timetables, which can raise costs. Some parents also worry that if school begins later, their children will simply go to bed later still, cancelling out the benefit.

F. Experts disagree about how to respond. Dr Hannah Cole, a sleep scientist, argues that start times should be set by biology rather than tradition, and that no secondary school should begin before 8.30. The education researcher Marcus Bell is more cautious: he accepts the science but believes schools should first try cheaper changes, such as teaching students about sleep and avoiding homework deadlines late at night. Meanwhile, the doctor Leila Ahmadi points out that screens in bedrooms delay sleep further, and she believes families have as much responsibility as schools.`,
    groups: [
      { id: "people", layout: "matching", instructions: "Match each statement with the correct person, A, B or C. You may use any letter more than once.", title: "List of people",
        options: ["Hannah Cole", "Marcus Bell", "Leila Ahmadi"] },
      { id: "summary", layout: "wordbox", instructions: "Complete the summary using the list of words, A–J.", title: "Teenagers and sleep",
        text: "During adolescence, melatonin is released about two hours ___ in the evening than in childhood. Most teenagers need at least ___ hours of sleep, but many sleep less on school nights. Too little sleep can affect how well students form ___. In one study, a later start meant students slept 43 minutes ___ each night, and ___ improved.",
        options: ["earlier", "later", "eight", "ten", "memories", "friendships", "more", "less", "attendance", "homework"] },
    ],
    questions: [
      { type: "heading", prompt: "Heading for paragraph A", options: MOCK_P2_HEADINGS, answer: ["E"], tag: "reading_matching_headings",
        proof: "suggests that the change has a biological basis", explanation: "A explains that the body releases its sleep hormone later: a body clock that moves." },
      { type: "heading", prompt: "Heading for paragraph B", options: MOCK_P2_HEADINGS, answer: ["H"], tag: "reading_matching_headings",
        proof: "school timetables rarely allow this", explanation: "B is about teenagers getting fewer hours of sleep than they need." },
      { type: "heading", prompt: "Heading for paragraph C", options: MOCK_P2_HEADINGS, answer: ["C"], tag: "reading_matching_headings",
        proof: "The effects of this shortfall go beyond tiredness.", explanation: "C lists the effects on memory, mood and health." },
      { type: "heading", prompt: "Heading for paragraph D", options: MOCK_P2_HEADINGS, answer: ["G"], tag: "reading_matching_headings",
        proof: "One of the best-known studies followed several schools", explanation: "D reports what happened when schools started later." },
      { type: "heading", prompt: "Heading for paragraph E", options: MOCK_P2_HEADINGS, answer: ["A"], tag: "reading_matching_headings",
        proof: "Changing start times is not without difficulties", explanation: "E lists the practical problems of later start times." },
      { type: "heading", prompt: "Heading for paragraph F", options: MOCK_P2_HEADINGS, answer: ["D"], tag: "reading_matching_headings",
        proof: "Experts disagree about how to respond.", explanation: "F gives three experts' different views.",
        trap: "Screens are mentioned in F, but only as one expert's point. 'Why teenagers prefer screens' is not what the paragraph is about." },
      { group: "people", prompt: "Schools should not start before a fixed time in the morning.", answer: ["A"], tag: "reading_matching_features",
        proof: "no secondary school should begin before 8.30", explanation: "Hannah Cole says no secondary school should begin before 8.30." },
      { group: "people", prompt: "Less expensive measures should be tried first.", answer: ["B"], tag: "reading_matching_features",
        proof: "schools should first try cheaper changes", explanation: "Marcus Bell wants cheaper changes first." },
      { group: "people", prompt: "Parents are partly responsible for solving the problem.", answer: ["C"], tag: "reading_matching_features",
        proof: "families have as much responsibility as schools", explanation: "Leila Ahmadi says families are as responsible as schools." },
      { group: "people", prompt: "Technology at home makes the problem worse.", answer: ["C"], tag: "reading_matching_features",
        proof: "screens in bedrooms delay sleep further", explanation: "Leila Ahmadi says screens delay sleep further.",
        trap: "Marcus Bell mentions late-night deadlines, but not technology." },
      { group: "summary", answer: ["B"], tag: "reading_summary_completion",
        proof: "around two hours later in the evening than it did in childhood", explanation: "Melatonin is released about two hours later." },
      { group: "summary", answer: ["C"], tag: "reading_summary_completion",
        proof: "need between eight and ten hours of sleep a night", explanation: "They need between eight and ten hours, so at least eight.",
        trap: "\"Ten\" is in the passage, but it is the top of the range, not the minimum." },
      { group: "summary", answer: ["E"], tag: "reading_summary_completion",
        proof: "Sleep plays an important part in forming memories", explanation: "Sleep helps form memories." },
      { group: "summary", answer: ["G"], tag: "reading_summary_completion",
        proof: "students slept an average of 43 minutes more each night", explanation: "They slept 43 minutes more." },
      { group: "summary", answer: ["I"], tag: "reading_summary_completion",
        proof: "attendance improved", explanation: "Attendance improved." },
    ],
},
  {
    slug: "reading-mock-1-p3",
    purpose: "mock",
    title: "Mock Reading Passage 3: Letting Nature Back In",
    difficulty: "hard",
    time: 20 * 60,
    tags: ["reading_mcq", "reading_tfng", "reading_sentence_completion"],
    passage: `Over the past twenty years, a new idea has entered debates about the environment: rewilding. In its original form, the term described large-scale projects in which land was returned to a natural state and animals that had disappeared, such as wolves or beavers, were brought back. More recently, the word has been applied to cities, where it usually means something far more modest: allowing parts of parks, verges and gardens to grow with less human control.

Supporters argue that urban rewilding brings benefits for both wildlife and people. Grass that is cut only once or twice a year allows wild flowers to set seed, which in turn supports insects that pollinate crops in the surrounding countryside. Areas of dense vegetation can absorb heavy rain and so reduce the risk of flooding, while trees and shrubs lower temperatures in streets that would otherwise trap heat. Several studies have also found that people who live near greener, less managed spaces report lower levels of stress, although it is difficult to separate this effect from other differences between neighbourhoods.

The approach has a financial appeal as well. Cutting grass regularly is one of the largest routine costs for many local councils, and some have found that mowing less often saves money that can be spent elsewhere. One city in northern Europe estimated that reducing mowing on roadside verges cut its maintenance costs by about a fifth within three years.

Not everyone is convinced. Some residents see long grass as a sign of neglect rather than of careful planning, and complaints about untidy parks are common in the first year of a new scheme. Others worry about practical matters: tall vegetation can hide litter, make paths feel less safe after dark and attract ticks. Sports clubs and families with young children may also lose open space that they used for play.

Ecologists add a more technical warning. Simply leaving land alone does not always increase the variety of species. On rich soils, a few vigorous plants such as nettles and coarse grasses can quickly take over, crowding out the wild flowers that the scheme was meant to encourage. For this reason, many projects still require careful management: the grass is cut at particular times of year, and the cuttings are removed so that the soil gradually becomes poorer and more species can survive.

Experience suggests that how a scheme is presented matters almost as much as how it is managed. Councils that mow a neat strip along the edge of a wild area, put up signs explaining its purpose and involve local schools in counting butterflies tend to receive far fewer complaints. In other words, a meadow that looks intentional is more likely to be accepted than one that appears to have been forgotten.

Whether urban rewilding can make a significant difference to wildlife remains an open question. Cities cover only a small share of most countries, and even large parks are surrounded by roads and buildings that many animals cannot cross. Some scientists argue that the real value of these projects is educational: by bringing nature into daily life, they may build public support for larger conservation efforts beyond the city.`,
    questions: [
      { type: "mcq", prompt: "In cities, the word \"rewilding\" usually refers to", options: ["bringing back large animals", "letting some areas grow with less control", "creating new national parks", "planting trees along every street"], answer: ["B"], tag: "reading_mcq",
        proof: "allowing parts of parks, verges and gardens to grow with less human control", explanation: "In cities it means letting some areas grow with less human control.",
        trap: "Bringing back animals was the original, large-scale meaning, not the city meaning." },
      { type: "tfng", prompt: "Wild flowers in cities can help farming nearby.", answer: ["TRUE"], tag: "reading_tfng",
        proof: "supports insects that pollinate crops in the surrounding countryside", explanation: "The flowers support insects that pollinate crops in the countryside." },
      { type: "tfng", prompt: "Dense vegetation can increase the risk of flooding.", answer: ["FALSE"], tag: "reading_tfng",
        proof: "can absorb heavy rain and so reduce the risk of flooding", explanation: "It reduces the risk, the opposite of the statement." },
      { type: "gap", prompt: "Trees and shrubs lower ______ in streets that would otherwise trap heat.", limit: 1, answer: ["temperatures", "temperature"], tag: "reading_sentence_completion",
        proof: "trees and shrubs lower temperatures in streets", explanation: "They lower temperatures." },
      { type: "mcq", prompt: "What does the writer say about the link between green spaces and lower stress?", options: ["It has been fully proven.", "It is hard to measure exactly.", "It only applies to children.", "It has never been studied."], answer: ["B"], tag: "reading_mcq",
        proof: "it is difficult to separate this effect from other differences between neighbourhoods", explanation: "Other differences between neighbourhoods make the effect hard to separate." },
      { type: "gap", prompt: "Cutting grass is one of the largest routine ______ for many councils.", limit: 1, answer: ["costs", "cost"], tag: "reading_sentence_completion",
        proof: "one of the largest routine costs for many local councils", explanation: "It is one of the largest routine costs." },
      { type: "tfng", prompt: "The city in northern Europe spent the money it saved on schools.", answer: ["NOT GIVEN"], tag: "reading_tfng",
        proof: "cut its maintenance costs by about a fifth within three years", explanation: "The saving is given, but not what the money was spent on." },
      { type: "tfng", prompt: "Tall vegetation can make paths seem less safe at night.", answer: ["TRUE"], tag: "reading_tfng",
        proof: "make paths feel less safe after dark", explanation: "\"After dark\" means at night." },
      { type: "mcq", prompt: "Why do many rewilding projects still need careful management?", options: ["To keep paths clear for walkers", "To stop a few strong plants from taking over", "To keep sports clubs happy", "To save even more money"], answer: ["B"], tag: "reading_mcq",
        proof: "a few vigorous plants such as nettles and coarse grasses can quickly take over", explanation: "Without management, a few vigorous plants take over." },
      { type: "gap", prompt: "On rich soils, plants such as ______ can crowd out wild flowers.", limit: 1, answer: ["nettles"], tag: "reading_sentence_completion",
        proof: "a few vigorous plants such as nettles", explanation: "Nettles (and coarse grasses) take over." },
      { type: "tfng", prompt: "Removing grass cuttings makes the soil richer.", answer: ["FALSE"], tag: "reading_tfng",
        proof: "the cuttings are removed so that the soil gradually becomes poorer", explanation: "Removing them makes the soil poorer." },
      { type: "gap", prompt: "Councils may mow a neat ______ along the edge of a wild area.", limit: 1, answer: ["strip"], tag: "reading_sentence_completion",
        proof: "mow a neat strip along the edge of a wild area", explanation: "They mow a neat strip." },
      { type: "gap", prompt: "Local schools can be involved in counting ______.", limit: 1, answer: ["butterflies"], tag: "reading_sentence_completion",
        proof: "involve local schools in counting butterflies", explanation: "Schools count butterflies." },
      { type: "gap", prompt: "Many animals cannot cross the roads and ______ around parks.", limit: 1, answer: ["buildings"], tag: "reading_sentence_completion",
        proof: "surrounded by roads and buildings that many animals cannot cross", explanation: "Roads and buildings surround even large parks." },
      { type: "mcq", prompt: "What is the writer's main point in the last paragraph?", options: ["Rewilding in cities is a waste of money.", "Cities are the best places for wildlife.", "The main value may be in changing public attitudes.", "More parks should be built instead."], answer: ["C"], tag: "reading_mcq",
        proof: "the real value of these projects is educational", explanation: "Its real value may be educational: building public support.",
        trap: "The paragraph doubts the effect on wildlife, but it doesn't call rewilding a waste." },
    ],
},
  {
    slug: "reading-fog-collectors",
    purpose: "practice",
    title: "Catching Water from Fog",
    difficulty: "medium",
    time: 20 * 60,
    tags: ["reading_matching_features", "reading_diagram_flowchart", "reading_summary_completion"],
    passage: `A. In a few dry coastal regions of the world, rain is rare but fog is common. For centuries, people living in these places noticed that trees on hillsides dripped with water on foggy mornings even when no rain had fallen. Since the 1980s, engineers have tried to copy this effect with fog collectors: large panels of fine mesh that catch tiny water droplets from the air.

B. A typical collector is a rectangle of plastic mesh about four metres high, held up between two wooden or metal posts. When wind pushes fog through the mesh, droplets hit the threads and join together. Once they are heavy enough, they run down the mesh into a gutter fixed along the bottom edge. From the gutter, a pipe carries the water downhill, through a simple sand filter, and into a storage tank. Because the water flows by gravity, no pump or electricity is needed.

C. The amount collected depends heavily on the site. Collectors work best on ridges that face the wind, at heights where fog is thickest. On a good site, one square metre of mesh can gather several litres a day, although the figure falls sharply in seasons with little fog. For this reason, project teams often measure fog for a full year with a small test panel before building anything larger.

D. Opinions differ on what limits the technology. Dr Elena Marsh, an engineer who has designed collectors for twenty years, believes the mesh itself is the main problem: early materials tore in strong wind and had to be replaced every few years. The geographer Tomás Ruiz argues instead that the real difficulty is social. In his view, projects fail when local people are not trained to repair them and no one is responsible for the tank. A third researcher, Amira Haddad, points out that newer three-dimensional meshes can catch up to twice as much water as the flat mesh used in early projects.

E. The water is generally clean enough for growing crops and, after filtering, often safe to drink. Some villages use it to irrigate small tree nurseries; as the young trees grow on the hillside, they begin to catch fog themselves, which may one day restore the forests that once covered the slopes.`,
    groups: [
      { id: "people", layout: "matching", instructions: "Match each statement with the correct person, A, B or C.", title: "List of people",
        options: ["Elena Marsh", "Tomás Ruiz", "Amira Haddad"] },
      { id: "flow", layout: "flowchart", instructions: "Complete the flow-chart. Choose ONE WORD ONLY from the passage for each answer.", title: "How a fog collector delivers water",
        steps: ["Wind pushes fog through the mesh.", "Droplets join together and run down into a ___.", "A pipe carries the water downhill through a ___ filter.", "The water reaches the tank by ___, so no pump is needed."] },
      { id: "summary", layout: "wordbox", instructions: "Complete the summary using the list of words, A–H.", title: "Where and how collectors are used",
        text: "Fog collectors are most effective on ridges that face the ___. The amount of water falls in seasons with ___ fog. Before building, teams usually spend a ___ measuring fog with a test panel. In some villages, the water is used to grow young ___, which may later catch fog too.",
        options: ["month", "trees", "wind", "heavy", "year", "little", "rain", "pumps"] },
      { id: "diagram", layout: "diagram", instructions: "Label the diagram. Choose ONE WORD ONLY from the passage for each answer.", title: "A fog collector",
        plan: { width: 320, height: 230, shapes: [
          { x: 30, y: 20, w: 10, h: 180 }, { x: 230, y: 20, w: 10, h: 180 },
          { x: 40, y: 30, w: 190, h: 110, kind: "water" },
          { x: 40, y: 140, w: 190, h: 12 },
          { x: 150, y: 152, w: 8, h: 30, kind: "path" },
          { x: 80, y: 182, w: 70, h: 30, label: "Filter" },
          { x: 160, y: 182, w: 90, h: 30, label: "Tank" },
        ], markers: [{ key: "11", x: 35, y: 100 }, { key: "12", x: 135, y: 85 }] } },
    ],
    questions: [
      { group: "people", prompt: "Some modern materials greatly increase the amount of water collected.", answer: ["C"], tag: "reading_matching_features",
        proof: "newer three-dimensional meshes can catch up to twice as much water", explanation: "Amira Haddad says the newer meshes catch up to twice as much water." },
      { group: "people", prompt: "A project's success depends on people knowing how to fix the equipment.", answer: ["B"], tag: "reading_matching_features",
        proof: "projects fail when local people are not trained to repair them", explanation: "Tomás Ruiz says projects fail when local people can't repair them.",
        trap: "Elena Marsh talks about repairs too, but her point is that the mesh tore, not who fixes it." },
      { group: "people", prompt: "Older collectors were damaged by the weather.", answer: ["A"], tag: "reading_matching_features",
        proof: "early materials tore in strong wind", explanation: "Elena Marsh says early materials tore in strong wind." },
      { group: "flow", answer: ["gutter"], limit: 1, tag: "reading_diagram_flowchart",
        proof: "run down the mesh into a gutter fixed along the bottom edge", explanation: "The droplets run down into a gutter along the bottom edge." },
      { group: "flow", answer: ["sand"], limit: 1, tag: "reading_diagram_flowchart",
        proof: "through a simple sand filter", explanation: "The pipe takes the water through a simple sand filter." },
      { group: "flow", answer: ["gravity"], limit: 1, tag: "reading_diagram_flowchart",
        proof: "Because the water flows by gravity, no pump or electricity is needed.", explanation: "The water flows by gravity, so there is no pump." },
      { group: "summary", answer: ["C"], tag: "reading_summary_completion",
        proof: "Collectors work best on ridges that face the wind", explanation: "The best ridges face the wind." },
      { group: "summary", answer: ["F"], tag: "reading_summary_completion",
        proof: "the figure falls sharply in seasons with little fog", explanation: "Less water is collected in seasons with little fog.",
        trap: "\"Heavy\" fits the grammar, but the passage says the amount falls when there is little fog." },
      { group: "summary", answer: ["E"], tag: "reading_summary_completion",
        proof: "measure fog for a full year with a small test panel", explanation: "Teams measure fog for a full year first.",
        trap: "\"Month\" is in the list, but the passage says a full year." },
      { group: "summary", answer: ["B"], tag: "reading_summary_completion",
        proof: "use it to irrigate small tree nurseries", explanation: "Villages water small tree nurseries, and the young trees later catch fog." },
      { group: "diagram", prompt: "Posts made of wood or ______", answer: ["metal"], limit: 1, tag: "reading_diagram_flowchart",
        proof: "held up between two wooden or metal posts", explanation: "The posts are wooden or metal." },
      { group: "diagram", prompt: "A panel of plastic ______", answer: ["mesh"], limit: 1, tag: "reading_diagram_flowchart",
        proof: "a rectangle of plastic mesh about four metres high", explanation: "The panel is plastic mesh." },
    ],
  },
  // General Training Reading (test_type "general"): Section 1 short notices, Section 2 a
  // workplace text, Section 3 a longer general-interest passage.
  {
    slug: "gt-reading-evening-classes",
    purpose: "practice",
    test_type: "general",
    free: true,
    title: "Evening Classes at the Community Centre",
    difficulty: "easy",
    time: 15 * 60,
    passage: `A. Beginner Pottery
Learn to make simple bowls and cups by hand and on the wheel. Thursday evenings, 7–9 pm, for six weeks. The fee includes clay, glazes and firing, so you only need to bring old clothes. Places are limited to ten, so book early.

B. Basic Car Care
Save money by learning to check the oil, change a tyre and replace wiper blades. Sessions take place at Brook Street Garage, a short walk from the centre, on two Saturday mornings. No experience is needed.

C. First Aid for Parents
What should you do if a child is choking or has a burn? This two-evening course is led by a qualified instructor and uses practice dummies of babies and children. Everyone who completes both evenings receives a certificate.

D. Conversational Spanish
Improve your speaking in a relaxed group. This course is not for complete beginners: you should already know basic phrases and be able to introduce yourself. Tuesdays, 6.30–8 pm, starting in March.

E. Phone and Computer Help
Do you struggle with video calls, online banking or emails? Volunteers will help you one to one. Please bring your own phone, tablet or laptop and its charger. Free for residents aged 65 and over; others pay a small fee.`,
    groups: [
      { id: "classes", layout: "matching", instructions: "Which class, A–E, matches each statement? You may use any letter more than once.", title: "Evening classes",
        options: ["Beginner Pottery", "Basic Car Care", "First Aid for Parents", "Conversational Spanish", "Phone and Computer Help"] },
    ],
    questions: [
      { group: "classes", prompt: "You get a document at the end to show you finished the course.", answer: ["C"], tag: "reading_matching_features",
        proof: "Everyone who completes both evenings receives a certificate", explanation: "The First Aid course gives a certificate to everyone who completes it." },
      { group: "classes", prompt: "Learners must bring their own equipment.", answer: ["E"], tag: "reading_matching_features",
        proof: "Please bring your own phone, tablet or laptop and its charger.", explanation: "Phone and Computer Help asks you to bring your own device.",
        trap: "Pottery mentions bringing old clothes, but those are not equipment for the class." },
      { group: "classes", prompt: "Some people do not have to pay.", answer: ["E"], tag: "reading_matching_features",
        proof: "Free for residents aged 65 and over", explanation: "Residents aged 65 and over pay nothing." },
      { group: "classes", prompt: "The price covers everything you use in the class.", answer: ["A"], tag: "reading_matching_features",
        proof: "The fee includes clay, glazes and firing", explanation: "The pottery fee includes all the materials." },
      { group: "classes", prompt: "The class does not meet at the community centre.", answer: ["B"], tag: "reading_matching_features",
        proof: "Sessions take place at Brook Street Garage, a short walk from the centre", explanation: "Car Care meets at a garage, not at the centre." },
      { type: "tfng", prompt: "The Spanish course is suitable for people who know no Spanish at all.", answer: ["FALSE"], tag: "reading_tfng",
        proof: "This course is not for complete beginners", explanation: "The course is not for complete beginners, so it isn't for people who know no Spanish." },
      { type: "tfng", prompt: "No more than ten people can join the pottery class.", answer: ["TRUE"], tag: "reading_tfng",
        proof: "Places are limited to ten", explanation: "Places are limited to ten." },
      { type: "tfng", prompt: "The First Aid instructor works as a nurse at a local hospital.", answer: ["NOT GIVEN"], tag: "reading_tfng",
        proof: "led by a qualified instructor", explanation: "We only know the instructor is qualified. Their job outside the course isn't mentioned.",
        trap: "A first aid instructor might be a nurse, but the notice doesn't say so. Don't add your own knowledge." },
    ],
  },
  {
    slug: "gt-reading-hotel-staff-guide",
    purpose: "practice",
    test_type: "general",
    title: "A Guide for New Hotel Staff",
    difficulty: "medium",
    time: 20 * 60,
    passage: `Welcome to the team at Harbour View Hotel. This guide explains the practical points that new staff ask about most often in their first weeks.

Uniform
You will be given three uniform shirts on your first day. Shirts are washed by the hotel laundry: leave them in the blue bag outside the staff room before the end of your shift and they will be returned within two days. Staff must provide their own black shoes, which should have non-slip soles.

Breaks
Anyone working a shift of six hours or more is entitled to a 30-minute unpaid break. Breaks must be agreed with your supervisor at the start of the shift, as the restaurant cannot be left without cover. Free meals are served in the staff canteen between 11 am and 2 pm and again between 6 pm and 8 pm.

Swapping shifts
If you need to change a shift, you may swap with a colleague who does the same job. Both of you must sign the swap form, and your manager must approve it at least 48 hours before the shift begins.

If you are ill
Phone the duty manager no later than two hours before your shift starts; a text message or email is not accepted. If you are away for more than three days in a row, you will need a note from a doctor.

Training
All new staff complete a fire safety session in their first week. Kitchen staff also complete a food hygiene course, which the hotel pays for. Staff who wish to learn another role, such as reception work, can ask their manager about the cross-training scheme after six months.`,
    questions: [
      { type: "gap", prompt: "Used shirts should be left in the ______ outside the staff room.", limit: 2, answer: ["blue bag"], tag: "reading_sentence_completion",
        proof: "leave them in the blue bag outside the staff room", explanation: "Shirts go in the blue bag outside the staff room." },
      { type: "gap", prompt: "Staff shoes must be black and have ______.", limit: 2, answer: ["non-slip soles"], tag: "reading_sentence_completion",
        proof: "which should have non-slip soles", explanation: "Shoes should have non-slip soles." },
      { type: "tfng", prompt: "Staff are paid for their break on long shifts.", answer: ["FALSE"], tag: "reading_tfng",
        proof: "is entitled to a 30-minute unpaid break", explanation: "The break is unpaid.",
        trap: "\"Entitled to\" sounds like a benefit, but the next word is \"unpaid\"." },
      { type: "mcq", prompt: "When can staff get a free meal?", options: ["At any time during their shift", "Around midday and in the early evening", "Only at breakfast", "Only at the end of a shift"], answer: ["B"], tag: "reading_mcq",
        proof: "Free meals are served in the staff canteen between 11 am and 2 pm and again between 6 pm and 8 pm.", explanation: "Meals are served from 11 to 2 and from 6 to 8: midday and early evening." },
      { type: "gap", prompt: "A manager must approve a shift swap at least ______ before the shift.", limit: 2, answer: ["48 hours"], tag: "reading_sentence_completion",
        proof: "at least 48 hours before the shift begins", explanation: "Approval is needed at least 48 hours before." },
      { type: "tfng", prompt: "Staff who are ill can send a text message to the duty manager.", answer: ["FALSE"], tag: "reading_tfng",
        proof: "a text message or email is not accepted", explanation: "You must phone; a text message is not accepted." },
      { type: "tfng", prompt: "Staff need a doctor's note for every day they are ill.", answer: ["FALSE"], tag: "reading_tfng",
        proof: "If you are away for more than three days in a row, you will need a note from a doctor.", explanation: "A note is only needed after more than three days in a row." },
      { type: "tfng", prompt: "Kitchen staff do not have to pay for their food hygiene course.", answer: ["TRUE"], tag: "reading_tfng",
        proof: "which the hotel pays for", explanation: "The hotel pays for the course." },
      { type: "tfng", prompt: "New staff are paid extra for attending the fire safety session.", answer: ["NOT GIVEN"], tag: "reading_tfng",
        proof: "All new staff complete a fire safety session in their first week.", explanation: "The guide says staff attend, but nothing about extra pay." },
      { type: "mcq", prompt: "A member of staff who wants to train for reception work should", options: ["ask their manager after six months", "sign a swap form", "start in their first week", "pay for a course"], answer: ["A"], tag: "reading_mcq",
        proof: "can ask their manager about the cross-training scheme after six months", explanation: "They can ask their manager about cross-training after six months." },
    ],
  },
  {
    slug: "gt-reading-town-markets",
    purpose: "practice",
    test_type: "general",
    title: "The Return of the Town Market",
    difficulty: "medium",
    time: 20 * 60,
    passage: `A. Fifty years ago, almost every small town had a weekly market where farmers sold vegetables, eggs and cheese directly to local people. As supermarkets spread, many of these markets disappeared. Shoppers preferred to buy everything under one roof, with free parking and long opening hours, and traders found it hard to compete on price.

B. Since the early 2000s, however, markets have been returning. Some local councils have reopened old market halls, while volunteers in other towns have started small markets in car parks or school grounds. Organisers say that customers come not only to shop but also to meet neighbours, and many markets now include live music and food stalls.

C. For farmers, the attraction is simple. When they sell to a supermarket, a large share of the final price goes to the companies that pack, transport and sell the food. At a market, the farmer keeps the whole price. One study of small vegetable growers found that those who sold at markets earned almost twice as much per kilo as those who sold only to wholesalers.

D. Markets also face real difficulties. Bad weather can keep customers away, and traders must pay for a stall whether they sell anything or not. Many farmers find it hard to spend a whole day at a market during the busiest months of the growing season. Some markets have also been criticised for high prices, which can make them feel like places for wealthier shoppers only.

E. To answer this criticism, a number of markets now accept vouchers from local food schemes, so that families on low incomes can buy fresh produce. Others have moved to evening hours so that people can shop after work. Supporters believe that if markets keep adapting in this way, they will remain part of town life for many years to come.`,
    groups: [
      { id: "summary", layout: "wordbox", instructions: "Complete the summary using the list of words, A–J.", title: "The challenges markets face",
        text: "Traders must pay for a ___ even if they sell nothing. Farmers have little time during the busiest part of the ___ season. Some people think market prices are too ___. To help, some markets accept ___ from food schemes, and others now open in the ___.",
        options: ["vouchers", "low", "stall", "evening", "winter", "high", "growing", "cash", "morning", "car"] },
    ],
    questions: [
      { type: "heading", prompt: "Heading for paragraph A", options: GT_MARKET_HEADINGS, answer: ["B"], tag: "reading_matching_headings",
        proof: "As supermarkets spread, many of these markets disappeared.", explanation: "A explains how markets declined when supermarkets spread." },
      { type: "heading", prompt: "Heading for paragraph B", options: GT_MARKET_HEADINGS, answer: ["E"], tag: "reading_matching_headings",
        proof: "customers come not only to shop but also to meet neighbours", explanation: "B describes markets coming back, and people coming to meet neighbours." },
      { type: "heading", prompt: "Heading for paragraph C", options: GT_MARKET_HEADINGS, answer: ["A"], tag: "reading_matching_headings",
        proof: "At a market, the farmer keeps the whole price.", explanation: "C explains why farmers prefer to sell at markets.",
        trap: "C mentions supermarkets and prices, but it doesn't explain how supermarkets set their prices." },
      { type: "heading", prompt: "Heading for paragraph D", options: GT_MARKET_HEADINGS, answer: ["D"], tag: "reading_matching_headings",
        proof: "Markets also face real difficulties.", explanation: "D lists problems for traders (weather, stall fees, time) and shoppers (prices)." },
      { type: "heading", prompt: "Heading for paragraph E", options: GT_MARKET_HEADINGS, answer: ["C"], tag: "reading_matching_headings",
        proof: "so that families on low incomes can buy fresh produce", explanation: "E describes changes that let more people use markets." },
      { type: "tfng", prompt: "Some new markets were started by volunteers.", answer: ["TRUE"], tag: "reading_tfng",
        proof: "volunteers in other towns have started small markets in car parks or school grounds", explanation: "Volunteers have started small markets." },
      { type: "tfng", prompt: "Most markets now have more food stalls than vegetable stalls.", answer: ["NOT GIVEN"], tag: "reading_tfng",
        proof: "many markets now include live music and food stalls", explanation: "Food stalls are mentioned, but there's no comparison with vegetable stalls.",
        trap: "\"Food stalls\" appears in the passage, but the comparison in the statement doesn't." },
      { type: "tfng", prompt: "Growers who sold at markets earned only a little more per kilo.", answer: ["FALSE"], tag: "reading_tfng",
        proof: "earned almost twice as much per kilo", explanation: "They earned almost twice as much: much more, not a little." },
      { group: "summary", answer: ["C"], tag: "reading_summary_completion",
        proof: "traders must pay for a stall whether they sell anything or not", explanation: "They pay for a stall even with no sales." },
      { group: "summary", answer: ["G"], tag: "reading_summary_completion",
        proof: "during the busiest months of the growing season", explanation: "The busiest months of the growing season." },
      { group: "summary", answer: ["F"], tag: "reading_summary_completion",
        proof: "Some markets have also been criticised for high prices", explanation: "Prices are criticised as high.",
        trap: "\"Low\" appears in the passage (\"low incomes\"), but it describes families, not prices." },
      { group: "summary", answer: ["A"], tag: "reading_summary_completion",
        proof: "a number of markets now accept vouchers from local food schemes", explanation: "Markets accept vouchers from food schemes." },
      { group: "summary", answer: ["D"], tag: "reading_summary_completion",
        proof: "Others have moved to evening hours", explanation: "Some markets now open in the evening." },
    ],
  },
];

// 5-minute drills that target one question type (PRD Flow 3, Task 1).
export const readingDrills = [
  {
    slug: "drill-reading-tfng",
    title: "Drill: True / False / Not Given",
    tags: ["reading_tfng"],
    passage: `The city library introduced evening opening hours last year. Visitor numbers after 6 pm rose steadily during the first three months and then levelled off. Most evening visitors were students, although a reading group for retired people also began meeting on Thursdays. The library plans to review the scheme next spring.`,
    questions: [
      { type: "tfng", prompt: "The library now opens in the evening.", answer: ["TRUE"], tag: "reading_tfng", proof: "The city library introduced evening opening hours last year.", explanation: "Evening hours were introduced." },
      { type: "tfng", prompt: "Evening visitor numbers kept rising for a whole year.", answer: ["FALSE"], tag: "reading_tfng", proof: "rose steadily during the first three months and then levelled off", explanation: "They levelled off after three months.", trap: "'Rose steadily' is true only for the first three months." },
      { type: "tfng", prompt: "Students paid less for evening access.", answer: ["NOT GIVEN"], tag: "reading_tfng", proof: "Most evening visitors were students", explanation: "Prices are never mentioned.", ur: "Qeemat ka koi zikr nahi, is liye NOT GIVEN." },
      { type: "tfng", prompt: "A group of retired people meets at the library weekly.", answer: ["TRUE"], tag: "reading_tfng", proof: "a reading group for retired people also began meeting on Thursdays", explanation: "They meet on Thursdays, i.e. weekly." },
      { type: "tfng", prompt: "The scheme will definitely continue after next spring.", answer: ["NOT GIVEN"], tag: "reading_tfng", proof: "The library plans to review the scheme next spring.", explanation: "A review is planned; the result is unknown." },
    ],
  },
  {
    slug: "drill-reading-headings",
    title: "Drill: Matching Headings",
    tags: ["reading_matching_headings"],
    passage: `A. Many people assume that bees only make honey. In fact, their most valuable work is pollination, which allows many fruit and vegetable crops to produce food.

B. Bee numbers have fallen in several regions. Scientists point to a combination of causes, including disease, the loss of wild flowers and certain pesticides.

C. Some farmers now plant strips of wild flowers beside their fields. These strips provide food for bees throughout the season and can increase the yield of nearby crops.`,
    questions: [
      { type: "heading", prompt: "Heading for paragraph A", options: ["More than honey", "A decline with many causes", "Farmers fight back"], answer: ["A"], tag: "reading_matching_headings", proof: "their most valuable work is pollination", explanation: "A explains bees do more than make honey." },
      { type: "heading", prompt: "Heading for paragraph B", options: ["More than honey", "A decline with many causes", "Farmers fight back"], answer: ["B"], tag: "reading_matching_headings", proof: "Scientists point to a combination of causes", explanation: "B is about falling numbers and their causes." },
      { type: "heading", prompt: "Heading for paragraph C", options: ["More than honey", "A decline with many causes", "Farmers fight back"], answer: ["C"], tag: "reading_matching_headings", proof: "Some farmers now plant strips of wild flowers beside their fields.", explanation: "C describes what farmers are doing." },
      { type: "tfng", prompt: "Pesticides are the only cause of falling bee numbers.", answer: ["FALSE"], tag: "reading_tfng", proof: "a combination of causes", explanation: "There is a combination of causes." },
      { type: "tfng", prompt: "Flower strips can increase the yield of nearby crops.", answer: ["TRUE"], tag: "reading_tfng", proof: "can increase the yield of nearby crops", explanation: "Stated directly." },
    ],
  },
  {
    slug: "drill-reading-completion",
    title: "Drill: Sentence Completion",
    tags: ["reading_sentence_completion"],
    passage: `Mangrove forests grow along tropical coastlines where salt water meets fresh water. Their tangled roots slow down waves and trap mud, which helps protect the shore from erosion. Young fish shelter among the roots, so mangroves also support local fishing. In recent decades, large areas have been cleared for shrimp farms and tourist resorts.`,
    questions: [
      { type: "gap", prompt: "Mangroves grow where salt water meets ______.", limit: 2, answer: ["fresh water", "freshwater"], tag: "reading_sentence_completion", proof: "where salt water meets fresh water", explanation: "Salt water meets fresh water." },
      { type: "gap", prompt: "The roots slow down ______.", limit: 1, answer: ["waves"], tag: "reading_sentence_completion", proof: "Their tangled roots slow down waves", explanation: "They slow down waves." },
      { type: "gap", prompt: "By trapping mud, roots protect the shore from ______.", limit: 1, answer: ["erosion"], tag: "reading_sentence_completion", proof: "protect the shore from erosion", explanation: "Erosion." },
      { type: "gap", prompt: "Young ______ shelter among the roots.", limit: 1, answer: ["fish"], tag: "reading_sentence_completion", proof: "Young fish shelter among the roots", explanation: "Young fish." },
      { type: "gap", prompt: "Areas have been cleared for shrimp farms and tourist ______.", limit: 1, answer: ["resorts"], tag: "reading_sentence_completion", proof: "shrimp farms and tourist resorts", explanation: "Tourist resorts." },
    ],
  },
  {
    slug: "drill-reading-matching-features",
    title: "Drill: Matching People and Ideas",
    tags: ["reading_matching_features"],
    passage: `Why do some cities have so few trees? Three researchers give different answers. The planner Ruth Okafor says the main cause is cost: a street tree needs years of watering before it can survive alone, and many councils stop paying after the first summer. The ecologist Daniel Pérez blames the ground itself. Under most pavements, he explains, the soil is pressed so hard that roots cannot spread. The historian Mei Lin looks further back. She notes that many old streets were laid out before anyone thought of planting along them, so there is simply no space left between the road and the buildings.`,
    groups: [
      { id: "people", layout: "matching", instructions: "Match each statement with the correct person, A, B or C.", title: "List of people",
        options: ["Ruth Okafor", "Daniel Pérez", "Mei Lin"] },
    ],
    questions: [
      { group: "people", prompt: "Hard soil stops young trees from growing properly.", answer: ["B"], tag: "reading_matching_features",
        proof: "the soil is pressed so hard that roots cannot spread", explanation: "Daniel Pérez says the soil is too hard for roots." },
      { group: "people", prompt: "Some streets were never designed to have trees.", answer: ["C"], tag: "reading_matching_features",
        proof: "many old streets were laid out before anyone thought of planting along them", explanation: "Mei Lin says old streets were planned without trees in mind." },
      { group: "people", prompt: "Care for new trees often ends too early.", answer: ["A"], tag: "reading_matching_features",
        proof: "many councils stop paying after the first summer", explanation: "Ruth Okafor says councils stop paying after the first summer.",
        trap: "Daniel Pérez also talks about young trees, but his point is the soil, not the care." },
      { group: "people", prompt: "There is no room for trees in some places.", answer: ["C"], tag: "reading_matching_features",
        proof: "there is simply no space left between the road and the buildings", explanation: "Mei Lin says there is no space left. A letter can be used more than once." },
    ],
  },
  {
    slug: "drill-reading-summary",
    title: "Drill: Summary with a Word Box",
    tags: ["reading_summary_completion"],
    passage: `Night markets have become popular in many towns. They usually open after the heat of the day, when families have finished work. Most stalls sell cooked food, but some sell clothes, toys or handmade goods. For small traders, the markets are attractive because renting a stall for one evening costs far less than renting a shop. Town councils like them too: streets that were empty after dark now feel busy and safe.`,
    groups: [
      { id: "summary", layout: "wordbox", instructions: "Complete the summary using the list of words, A–G.", title: "Night markets",
        text: "Night markets open when the ___ of the day has passed. Most stalls sell ___. Traders like them because a stall is much ___ than a shop. Councils say streets now feel busier and ___.",
        options: ["noise", "heat", "food", "cheaper", "larger", "safer", "clothes"] },
    ],
    questions: [
      { group: "summary", answer: ["B"], tag: "reading_summary_completion",
        proof: "after the heat of the day", explanation: "The markets open after the heat of the day." },
      { group: "summary", answer: ["C"], tag: "reading_summary_completion",
        proof: "Most stalls sell cooked food", explanation: "Most stalls sell cooked food.",
        trap: "Clothes are sold too, but only by some stalls, not most." },
      { group: "summary", answer: ["D"], tag: "reading_summary_completion",
        proof: "costs far less than renting a shop", explanation: "\"Costs far less\" means much cheaper." },
      { group: "summary", answer: ["F"], tag: "reading_summary_completion",
        proof: "now feel busy and safe", explanation: "The streets now feel busy and safe." },
    ],
  },
  {
    slug: "drill-reading-flowchart",
    title: "Drill: Flow-chart Completion",
    tags: ["reading_diagram_flowchart"],
    passage: `Paper can be recycled several times. First, used paper is collected and taken to a recycling plant, where it is sorted by type. The sorted paper is then mixed with water in a large tank until it becomes a soft pulp. Any ink is removed by adding soap and blowing air through the mixture, which carries the ink to the surface as foam. Finally, the clean pulp is spread thinly on a moving belt and pressed between hot rollers until it is dry.`,
    groups: [
      { id: "flow", layout: "flowchart", instructions: "Complete the flow-chart. Choose ONE WORD ONLY from the passage for each answer.", title: "Recycling paper",
        steps: ["Used paper is collected and ___ by type.", "It is mixed with water to make a soft ___.", "Soap and air lift the ink to the surface as ___.", "The pulp is pressed between hot ___ until dry."] },
    ],
    questions: [
      { group: "flow", answer: ["sorted"], limit: 1, tag: "reading_diagram_flowchart",
        proof: "where it is sorted by type", explanation: "At the plant the paper is sorted by type." },
      { group: "flow", answer: ["pulp"], limit: 1, tag: "reading_diagram_flowchart",
        proof: "until it becomes a soft pulp", explanation: "Mixing with water makes a soft pulp." },
      { group: "flow", answer: ["foam"], limit: 1, tag: "reading_diagram_flowchart",
        proof: "carries the ink to the surface as foam", explanation: "The ink rises as foam.",
        trap: "\"Soap\" is in the same sentence, but it is what you add, not what the ink becomes." },
      { group: "flow", answer: ["rollers"], limit: 1, tag: "reading_diagram_flowchart",
        proof: "pressed between hot rollers until it is dry", explanation: "Hot rollers press and dry the pulp." },
    ],
  },
  {
    slug: "drill-reading-table",
    title: "Drill: Table Completion",
    tags: ["reading_diagram_flowchart"],
    passage: `Three kinds of renewable power are common in small towns. Solar panels are usually fixed to roofs, where they turn sunlight into electricity; their main drawback is that they produce nothing at night. Small wind turbines are placed on open hills and work best in winter, when winds are strongest, but some neighbours complain about the noise. Micro-hydro systems use the flow of a stream to turn a wheel. They give steady power all year, although they can only be built where there is running water close by.`,
    groups: [
      { id: "table", layout: "table", instructions: "Complete the table. Choose ONE WORD ONLY from the passage for each answer.", title: "Renewable power in small towns",
        columns: ["Type", "Usual place", "Drawback"],
        rows: [
          ["Solar panels", "on ___", "no power at ___"],
          ["Wind turbines", "on open hills", "some people dislike the ___"],
          ["Micro-hydro", "beside a ___", "needs running water nearby"],
        ] },
    ],
    questions: [
      { group: "table", answer: ["roofs", "roof"], limit: 1, tag: "reading_diagram_flowchart",
        proof: "Solar panels are usually fixed to roofs", explanation: "Solar panels are usually fixed to roofs." },
      { group: "table", answer: ["night"], limit: 1, tag: "reading_diagram_flowchart",
        proof: "they produce nothing at night", explanation: "They produce nothing at night.",
        trap: "\"Sunlight\" is nearby, but the drawback is when there is none: at night." },
      { group: "table", answer: ["noise"], limit: 1, tag: "reading_diagram_flowchart",
        proof: "some neighbours complain about the noise", explanation: "Neighbours complain about the noise." },
      { group: "table", answer: ["stream"], limit: 1, tag: "reading_diagram_flowchart",
        proof: "use the flow of a stream to turn a wheel", explanation: "Micro-hydro uses a stream." },
    ],
  },
];

// 5-minute vocabulary drills (PRD Flow 3, Task 3): collocations in context.
export const vocabDrills = [
  {
    slug: "drill-vocab-collocations-1",
    title: "Collocations: Education",
    tags: ["vocab", "vocab_collocations"],
    passage: "Choose the word that sounds natural to an examiner.",
    questions: [
      { type: "mcq", prompt: "Students need to ______ progress before the exam.", options: ["make", "do", "take", "get"], answer: ["A"], tag: "vocab", proof: null, explanation: "We 'make progress'." },
      { type: "mcq", prompt: "Many universities ______ research into climate change.", options: ["make", "conduct", "play", "give"], answer: ["B"], tag: "vocab", proof: null, explanation: "Research is 'conducted' (or 'carried out')." },
      { type: "mcq", prompt: "Online courses have ______ an important role during the pandemic.", options: ["made", "done", "played", "had"], answer: ["C"], tag: "vocab", proof: null, explanation: "Something 'plays a role'." },
      { type: "mcq", prompt: "Teachers should ______ attention to quieter students.", options: ["give", "pay", "make", "put"], answer: ["B"], tag: "vocab", proof: null, explanation: "We 'pay attention'." },
      { type: "mcq", prompt: "Parents often ______ pressure on children to get high marks.", options: ["do", "make", "put", "take"], answer: ["C"], tag: "vocab", proof: null, explanation: "We 'put pressure on' someone." },
    ],
  },
  {
    slug: "drill-vocab-collocations-2",
    title: "Collocations: Environment",
    tags: ["vocab", "vocab_collocations"],
    passage: "Choose the word that sounds natural to an examiner.",
    questions: [
      { type: "mcq", prompt: "Governments must ______ action on air pollution.", options: ["make", "take", "do", "give"], answer: ["B"], tag: "vocab", proof: null, explanation: "We 'take action'." },
      { type: "mcq", prompt: "Cars are a major ______ of carbon emissions.", options: ["source", "origin", "root", "base"], answer: ["A"], tag: "vocab", proof: null, explanation: "A 'major source of' emissions." },
      { type: "mcq", prompt: "Recycling helps to ______ waste.", options: ["lessen down", "reduce", "decrease down", "lower down"], answer: ["B"], tag: "vocab", proof: null, explanation: "'Reduce waste' is the natural collocation." },
      { type: "mcq", prompt: "Deforestation poses a serious ______ to wildlife.", options: ["danger", "threat", "risk", "harm"], answer: ["B"], tag: "vocab", proof: null, explanation: "Something 'poses a threat to'." },
      { type: "mcq", prompt: "Renewable energy can ______ our dependence on oil.", options: ["cut", "slash down", "cut off", "drop"], answer: ["A"], tag: "vocab", proof: null, explanation: "'Cut our dependence' is natural." },
    ],
  },
  {
    slug: "drill-vocab-collocations-3",
    title: "Collocations: Work and Technology",
    tags: ["vocab", "vocab_collocations"],
    passage: "Choose the word that sounds natural to an examiner.",
    questions: [
      { type: "mcq", prompt: "Automation may ______ many jobs in factories.", options: ["replace", "exchange", "substitute", "change"], answer: ["A"], tag: "vocab", proof: null, explanation: "Machines 'replace jobs'." },
      { type: "mcq", prompt: "Employees need to ______ a balance between work and family.", options: ["make", "hit", "strike", "do"], answer: ["C"], tag: "vocab", proof: null, explanation: "We 'strike a balance'." },
      { type: "mcq", prompt: "Social media has had a ______ impact on how we communicate.", options: ["strong", "profound", "heavy", "big"], answer: ["B"], tag: "vocab", proof: null, explanation: "'A profound impact' is a Band 7+ collocation." },
      { type: "mcq", prompt: "Companies should ______ in staff training.", options: ["spend", "invest", "pay", "put"], answer: ["B"], tag: "vocab", proof: null, explanation: "We 'invest in' training." },
      { type: "mcq", prompt: "Working from home can ______ productivity.", options: ["boost", "raise up", "grow", "lift up"], answer: ["A"], tag: "vocab", proof: null, explanation: "'Boost productivity' is natural." },
    ],
  },
];
