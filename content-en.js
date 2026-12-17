/* Stride 21 — English content: workout names, routines, tips. Same shape as content.js. */
(function (root) {
  'use strict';

  var TYPES = {
    long:     { name: 'Long run', tag: 'Long', effort: 'A comfortable pace where you can talk in full sentences. The goal is distance, not speed.' },
    easy:     { name: 'Easy run', tag: 'Easy', effort: 'Truly easy, slower than you think. Calm breathing and easy talking.' },
    recovery: { name: 'Recovery run', tag: 'Recovery', effort: 'The slowest run of the week. Its job is to get blood flowing after the long run.' },
    tempo:    { name: 'Tempo run', tag: 'Tempo', effort: 'A strong, steady effort that stays under control. You can only say a few words.' },
    interval: { name: 'Speed intervals', tag: 'Speed', effort: 'Each rep a little faster than your 10K pace, with a full jog recovery between reps.' },
    hills:    { name: 'Hill repeats', tag: 'Hills', effort: 'Drive up with short steps and active arms, then walk or jog back down.' },
    progress: { name: 'Progression run', tag: 'Progression', effort: 'Start easy, and near the end build gradually up to race pace.' },
    pace:     { name: 'Race pace run', tag: 'Race pace', effort: 'Get used to the pace you will run the 21 km at. Steady and fairly comfortable.' },
    fartlek:  { name: 'Light fartlek', tag: 'Fartlek', effort: 'An easy run with short faster surges by feel, no pressure.' },
    rest:     { name: 'Rest', tag: 'Rest', effort: 'Rest is part of training. Your muscles get stronger while you rest.' },
    race:     { name: 'Half marathon day', tag: 'Race', effort: 'Start slower than race pace for the first 3 km, then settle in. If you still have energy, use it after km 16.' }
  };

  var PHASES = {
    base: 'Base', build: 'Build', peak: 'Peak', cutback: 'Lighter week', taper: 'Taper', race: 'Race week'
  };

  var STRENGTH = {
    A: {
      name: 'Runner strength (A)', mins: 25,
      intro: 'After an easy run or in the evening. 3 rounds, with a minute of rest between rounds.',
      items: [
        ['Bodyweight squats', '3 × 12', 'Feet shoulder-width apart, knees in line with your toes, back straight.'],
        ['Reverse lunges', '3 × 10 each leg', 'Step back and lower slowly until the back knee nears the floor.'],
        ['Glute bridge', '3 × 15', 'On your back, press through your heels and lift your hips, squeezing for two seconds at the top.'],
        ['Calf raises', '3 × 15', 'On the edge of a step, rise slowly and lower slowly. To progress: one leg.'],
        ['Plank', '3 × 30 to 45 s', 'Body in a straight line, belly tight, steady breathing.'],
        ['Side plank', '2 × 30 s each side', 'Hips up, shoulder right above the elbow.']
      ]
    },
    B: {
      name: 'Runner strength (B)', mins: 25,
      intro: 'Focuses on balance and single-leg work, the closest move to a running stride.',
      items: [
        ['Step-ups', '3 × 10 each leg', 'Push up with the front leg, not by bouncing off the back one.'],
        ['Single-leg Romanian deadlift', '3 × 8 each leg', 'Hinge at the hips with a straight back while the free leg reaches back.'],
        ['Side-lying leg raises', '2 × 15 each side', 'On your side, lift the top leg slowly while keeping your hips still.'],
        ['Dead bug', '3 × 10', 'On your back, extend the opposite arm and leg with your lower back pressed to the floor.'],
        ['Bird dog', '3 × 10 each side', 'On hands and knees, slowly extend the opposite arm and leg.'],
        ['Wall sit', '3 × 30 to 45 s', 'Thighs about parallel to the floor, back against the wall.']
      ]
    },
    M: {
      name: 'Light mobility and stretching', mins: 12,
      intro: 'Race week: no heavy strength work. Just light movement to keep your muscles loose.',
      items: [
        ['Hip circles', '10 each way', 'Slow and within a comfortable range.'],
        ['Cat and camel', '10 times', 'With your breath, arch your back, then round it.'],
        ['World\u2019s greatest stretch', '5 each side', 'Forward lunge with a torso twist and the arm reaching up.'],
        ['Glute bridge', '2 × 10', 'A light wake-up, no strain.']
      ]
    }
  };

  var WARMUP = {
    name: 'Warm-up before every run', mins: 8,
    intro: 'Before any run, and especially before tempo, intervals and hills.',
    items: [
      ['Brisk walk, then jog', '5 minutes', 'Raise the heat gradually.'],
      ['Front-to-back leg swings', '10 each leg', 'Hold on to a wall.'],
      ['Side leg swings', '10 each leg', 'Relaxed, never forced.'],
      ['High knees', '20 meters', 'Short, quick steps.'],
      ['Butt kicks', '20 meters', 'Heels come up toward your glutes.'],
      ['A-skips', '2 × 20 meters', 'Knee up, landing on the front of your foot.']
    ]
  };

  var COOLDOWN = {
    name: 'Cool-down and stretches after running', mins: 8,
    intro: 'Walk 5 minutes, then hold each stretch 30 seconds without bouncing.',
    items: [
      ['Calf stretch', '30 s each leg', 'Hands on the wall, back heel on the floor.'],
      ['Hamstring stretch', '30 s each leg', 'Leg straight on a step, back straight.'],
      ['Quad stretch', '30 s each leg', 'Hold your foot behind you with knees together.'],
      ['Hip flexor stretch', '30 s each side', 'Lunge position, pushing your hips forward.'],
      ['Glute stretch (figure 4)', '30 s each side', 'On your back, ankle over the opposite knee.']
    ]
  };

  var STRIDES = 'At the end of the run: 4 to 6 strides of 20 seconds, fast but relaxed, with a minute of walking or jogging between them.';

  var TIPS = [
    { t: 'The pain rule', b: 'Normal tiredness is expected. Sharp pain, pain that grows while you run, or pain that makes you limp means stop right away and rest. If it lasts more than two days, see a doctor or a physiotherapist.' },
    { t: 'Easy means easy', b: 'Most of your weekly kilometers should be at a pace that lets you talk. Slow, easy running is what builds your ability to go 21 km.' },
    { t: 'The lighter week', b: 'Every two or three weeks comes a lighter week. Don\u2019t make up the distance; it is the week your body locks in what it gained.' },
    { t: 'Fuel on long runs', b: 'If the run goes past an hour and a quarter, drink water about every 20 minutes, and try a gel or dates every 30 to 40 minutes. Test everything in training before race day.' },
    { t: 'Weather and heat', b: 'Run early in the morning or after sunset. On hot days slow down, and don\u2019t compare your numbers with cooler days.' },
    { t: 'Sleep', b: 'Good sleep after a long run makes a bigger difference than any supplement. At least seven hours whenever you can.' },
    { t: 'Shoes', b: 'The shoes you wear on race day should have at least two long runs in them. Nothing new on race day.' },
    { t: 'The 10% rule', b: 'Don\u2019t raise your weekly distance by more than about 10% over the week before. The plan is built on this, so there is no need to rush.' },
    { t: 'Missed a day?', b: 'Don\u2019t squeeze two workouts into one day. Missed one? Carry on with the plan from the next day as if nothing happened.' },
    { t: 'Race week', b: 'Sleep well two nights before, eat familiar food, and lay out your clothes and race bib the night before. Start the race slower than you want to.' }
  ];

  var FEEL = ['Very hard', 'Hard', 'OK', 'Good', 'Great'];

  var api = { TYPES: TYPES, PHASES: PHASES, STRENGTH: STRENGTH, WARMUP: WARMUP, COOLDOWN: COOLDOWN, STRIDES: STRIDES, TIPS: TIPS, FEEL: FEEL };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ContentEN = api;
})(this);
