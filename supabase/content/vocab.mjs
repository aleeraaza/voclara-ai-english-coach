// Topic word banks for vocabulary review (docs/PREMIUM_PLAN.md 3.3 and 5.5). Original
// example sentences in simple English. build-vocab.mjs checks each example uses its word
// and interleaves the topics so a student's daily new cards vary.
// [word, part of speech, meaning, example]

export const topics = {
  Education: [
    ["curriculum", "noun", "all the subjects taught in a school or course", "The new curriculum includes two hours of coding a week."],
    ["literacy", "noun", "the ability to read and write", "Adult literacy classes help parents read with their children."],
    ["tuition", "noun", "money paid for teaching, or the teaching itself", "University tuition has risen sharply in many countries."],
    ["vocational", "adjective", "training people for a particular job", "Vocational courses teach practical skills such as plumbing."],
    ["assess", "verb", "to judge the quality or level of something", "Teachers assess students through projects as well as exams."],
    ["rote learning", "noun", "learning by repeating, without understanding", "Rote learning helps with facts but not with problem solving."],
  ],
  Environment: [
    ["mitigate", "verb", "to make something less harmful or serious", "Cities planted wildflowers to mitigate the loss of bee habitats."],
    ["emissions", "noun", "gases sent into the air, often from vehicles or factories", "Electric buses have cut the city's emissions by a third."],
    ["renewable", "adjective", "able to be replaced naturally, like wind or solar power", "Renewable energy now supplies half of the country's electricity."],
    ["biodiversity", "noun", "the variety of plants and animals in a place", "Draining the wetlands reduced biodiversity in the region."],
    ["deforestation", "noun", "cutting down forests on a large scale", "Deforestation is pushing many species towards extinction."],
    ["sustainable", "adjective", "able to continue without damaging the environment", "Sustainable farming protects the soil for future harvests."],
  ],
  Technology: [
    ["automation", "noun", "using machines to do work that people did", "Automation has replaced many jobs on factory floors."],
    ["innovation", "noun", "a new idea, method or invention", "Small companies often lead innovation in green technology."],
    ["obsolete", "adjective", "no longer used because something newer exists", "Fax machines became obsolete once email was common."],
    ["privacy", "noun", "the right to keep personal information to yourself", "Many users worry about their privacy on social media."],
    ["access", "noun", "the chance or right to use something", "Rural schools still lack access to fast internet."],
    ["reliant", "adjective", "needing something in order to work or live", "Young people are increasingly reliant on their phones."],
  ],
  Health: [
    ["sedentary", "adjective", "involving a lot of sitting and little exercise", "Office workers often lead a sedentary lifestyle."],
    ["obesity", "noun", "the state of being very overweight", "Sugar taxes aim to reduce childhood obesity."],
    ["preventive", "adjective", "intended to stop something bad from happening", "Preventive care is cheaper than treating serious illness."],
    ["well-being", "noun", "being healthy, comfortable and happy", "Green spaces improve the well-being of city residents."],
    ["epidemic", "noun", "a disease that spreads to many people at the same time", "Health workers acted quickly to stop the epidemic."],
    ["life expectancy", "noun", "how long a person is likely to live", "Life expectancy has risen thanks to cleaner water."],
  ],
  Work: [
    ["workforce", "noun", "all the people who work in a company or country", "Women now make up half of the country's workforce."],
    ["remote", "adjective", "done from home or far away, not in an office", "Remote work saves employees hours of travel each week."],
    ["productivity", "noun", "how much work is done in a period of time", "Shorter meetings can raise team productivity."],
    ["redundant", "adjective", "no longer needed for a job, so dismissed", "Hundreds of staff were made redundant when the factory closed."],
    ["incentive", "noun", "something that encourages a person to do something", "Bonuses are an incentive for staff to meet targets."],
    ["work-life balance", "noun", "the right amount of time for work and for personal life", "Flexible hours help parents keep a good work-life balance."],
  ],
  Cities: [
    ["urbanisation", "noun", "the movement of people from the countryside to cities", "Rapid urbanisation has put pressure on housing."],
    ["congestion", "noun", "too much traffic, so movement is slow", "A charge on cars reduced congestion in the city centre."],
    ["infrastructure", "noun", "basic systems such as roads, power and water", "The government plans to invest in rail infrastructure."],
    ["affordable", "adjective", "cheap enough for ordinary people to pay for", "Young workers struggle to find affordable housing."],
    ["pedestrian", "noun", "a person walking, not driving", "The main square is now open only to pedestrians."],
    ["amenities", "noun", "useful services such as parks, shops and libraries", "New suburbs often lack basic amenities."],
  ],
  Media: [
    ["coverage", "noun", "the reporting of news on TV, radio or online", "The election received wide coverage around the world."],
    ["misinformation", "noun", "false information, often spread by mistake", "Misinformation spreads faster than corrections online."],
    ["censorship", "noun", "stopping people from seeing or hearing certain information", "Writers protested against government censorship."],
    ["influential", "adjective", "having a strong effect on what people think or do", "Some bloggers are more influential than newspapers."],
    ["biased", "adjective", "unfairly supporting one side", "Readers complained that the report was biased."],
    ["advertising", "noun", "telling people about products to make them buy", "Advertising aimed at children is banned in some countries."],
  ],
  Crime: [
    ["deterrent", "noun", "something that makes people decide not to do a thing", "Long prison sentences are not always an effective deterrent."],
    ["rehabilitation", "noun", "helping someone return to a normal, useful life", "Education in prison supports rehabilitation."],
    ["offender", "noun", "a person who has broken the law", "Young offenders may do community service instead of prison."],
    ["surveillance", "noun", "careful watching of people, often with cameras", "Surveillance cameras cover most city streets."],
    ["reoffend", "verb", "to commit a crime again", "Prisoners who learn a trade are less likely to reoffend."],
    ["juvenile", "adjective", "relating to young people under the legal adult age", "Juvenile crime has fallen over the past decade."],
  ],
  Travel: [
    ["destination", "noun", "the place someone is travelling to", "The island has become a popular holiday destination."],
    ["itinerary", "noun", "a plan of a journey, with places and times", "Our itinerary includes three days in the mountains."],
    ["mass tourism", "noun", "very large numbers of tourists visiting the same places", "Mass tourism has damaged some historic town centres."],
    ["authentic", "adjective", "real and true to the local culture", "Travellers look for authentic food away from hotels."],
    ["commute", "verb", "to travel regularly between home and work", "Many people commute more than an hour each way."],
    ["carbon footprint", "noun", "the amount of carbon dioxide a person's activities produce", "Taking the train shrinks your carbon footprint."],
  ],
  Government: [
    ["legislation", "noun", "a law or a set of laws", "New legislation protects workers from unfair dismissal."],
    ["subsidise", "verb", "to pay part of the cost of something to help people", "The state subsidises public transport for students."],
    ["regulate", "verb", "to control something with rules", "Governments should regulate the use of personal data."],
    ["welfare", "noun", "help from the state for people in need", "Welfare payments support families on low incomes."],
    ["allocate", "verb", "to give money or resources for a purpose", "The council allocated more money to libraries."],
    ["policy", "noun", "a plan of action agreed by a government", "The new policy aims to cut plastic waste."],
  ],
};
