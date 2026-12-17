import { taskTemplates, starterSteps } from "./tasks";
import {
  committee,
  restoreSnapshot,
  type Activity,
  type Cost,
  type Guest,
  type Plan,
  type Snapshot,
} from "./model";

export function newGuest(): Guest {
  return {
    id: "",
    name: "",
    nickname: "",
    email: "",
    phone: "",
    status: "Expected",
    invited: false,
    stay: true,
    kart: true,
    surf: true,
    seats: 0,
    diet: "",
    notes: "",
  };
}

function activity(
  id: string,
  day: number,
  time: string,
  name: string,
  location: string,
  notes: string,
  url = "",
): Activity {
  return {
    id,
    day,
    time,
    name,
    location,
    notes,
    url,
    owner: "",
    status: "Proposed",
  };
}
function cost(
  id: string,
  name: string,
  basis: Cost["basis"],
  dollars: number,
): Cost {
  return { id, name, basis, amount: dollars * 100, estimate: true };
}
export function initialSnapshot(guests: Guest[] = []): Snapshot {
  const plan: Plan = {
    extra: Math.max(
      0,
      7 -
        guests.filter(
          (g) => g.status === "Expected" || g.status === "Confirmed",
        ).length,
    ),
    price: 60000,
    selected: "",
    houses: [],
    guests,
    members: committee.map((name) => ({
      status: name === "Sam Brand" ? "Declined" : "Expected",
      seats: 0,
      kart: true,
      surf: true,
      notes: "",
    })),
    costs: [
      cost("house", "House · two nights", "Fixed", 2400),
      cost("spit", "Spit hire", "Fixed", 180),
      cost("kart", "Go-karts · 2 × 10 min", "Per driver", 80),
      cost("surf", "Softboard · 2 hours", "Per surfer", 30),
      cost("food", "Food & lamb", "Per person", 85),
      cost("drinks", "Drinks at the house", "Per person", 100),
    ],
    tasks: taskTemplates.map(({ name }, i) => ({
      name,
      steps: starterSteps(i),
      id: "job-" + i,
      owner: "",
      due: "",
      priority: i < 2 ? "High" : "Normal",
      status: "To do",
      notes: "",
    })),
    polls: [
      {
        id: "lunch",
        name: "What’s for lunch on Saturday?",
        options: ["Fish and chips", "Burgers at the house"],
        votes: {},
        result: "",
      },
    ],
    agenda: [
      activity(
        "arrive",
        0,
        "Afternoon",
        "Arrive & settle in",
        "Cape Woolamai",
        "Drive down, check in and stock the fridge. Everyone covers their own travel.",
      ),
      activity(
        "pub",
        0,
        "Evening",
        "Dinner at the pub",
        "Local pub, TBD",
        "Everyone pays for their own dinner and drinks. Drivers need 0.00% BAC for karting tomorrow.",
      ),
      activity(
        "games",
        0,
        "After dinner",
        "Trivia & games",
        "The house",
        "Bring the questions and split into teams.",
      ),
      activity(
        "breakfast",
        1,
        "Early morning",
        "Breakfast",
        "The house",
        "Breakfast and coffee before heading to the circuit.",
      ),
      activity(
        "kart",
        1,
        "Morning",
        "Go-karting",
        "Phillip Island Go Karts, Back Beach Road",
        "Two 10-minute sessions. First get your eye in, then race the clock. Enclosed shoes and 0.00% BAC required.",
        "https://www.phillipislandgokarts.com.au/pricing/",
      ),
      activity(
        "lunch",
        1,
        "Lunch",
        "Fish and chips or burgers",
        "TBD",
        "Vote in Decisions. Lunch is covered.",
      ),
      activity(
        "surf",
        1,
        "Afternoon",
        "Surfing",
        "Island Surfboards, Smiths Beach",
        "Two hours of softboard hire. Check wetsuit needs and conditions, then head home to dry off.",
        "https://www.islandsurfboards.com.au/hire",
      ),
      activity(
        "roast",
        1,
        "Evening",
        "Lamb spit & beers",
        "The house",
        "Confirm house rules and allow time to set up the spit and cook.",
      ),
      activity(
        "home",
        2,
        "Morning",
        "Breakfast & pack up",
        "The house",
        "Clean up, check out and drive home. Coordinate lifts before leaving.",
      ),
    ],
  };
  return restoreSnapshot({ revision: 0, plan, history: [] });
}
