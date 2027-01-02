# Dead Orbit

Dead Orbit is a space-themed desktop app for a Star Citizen crew. It plans missions and counts down to them, tracks who brings which supplies, and has crew chat, private messages, announcements, requests and PvP challenges. It reads Star Citizen's own log and telemetry live while you play (with an overlay over the game, a phone or tablet second screen with buttons, and /showlocation), and it also has a set of offline Star Citizen tools: trade routes, mining, crafting, blueprints, ship parts, a DPS calculator, the Executive Hangar timer and Wikelo trades. A built-in AI answers questions about all of it, and a small helper window can show over the game.

**Current version: 1.92.** Download it from the [Releases page](https://github.com/Gmoney8129/dead-orbit/releases/latest) (Windows: `DeadOrbit-Windows.exe`, Linux: `DeadOrbit-linux-x64.tar.gz`).

Questions or ideas? Join the [Dead Orbit Discord](https://discord.gg/G2WUBvhUda). Members of the Dead Orbit Discord can type `/code` there to get the code to join the crew in the app (only they see it). Invite codes last 24 hours, then a new one is made. Dead Orbit is free; if you want to chip in, there is a [donation page](https://www.paypal.com/pool/9vioxWbB61).

It runs on Windows and Linux ([what Linux players need](#what-linux-players-need); macOS builds have to be made on a Mac), and as a phone app on iPhone and Android. Each copy keeps its data encrypted on its own computer. Crews share data over the local network or over the internet with an invite code.

**Contents**

- [What's new in 1.92](#whats-new-in-192): a Party page in the cockpit, real armor colors, ship damage that glows
- [What's new in 1.91](#whats-new-in-191): see your party's armor, gear and ships in the cockpit
- [What's new in 1.90](#whats-new-in-190): fixes for small windows and phones, and the AI knows where you are
- [What's new in 1.89](#whats-new-in-189): the Wikelo and Executive Hangar ships with their own parts and paint, and faster 3D ships
- [What's new in 1.88](#whats-new-in-188): every ship in its real paints in 3D, and armor in its real colors
- [What's new in 1.87](#whats-new-in-187): the Gear tab (gun calculator and armor builder), and exact categories in Locations
- [What's new in 1.86](#whats-new-in-186): your ship on the map in quantum travel, and your ship's real power pips
- [What's new in 1.85](#whats-new-in-185): the fastest route with every quantum stop, and your location after every jump
- [What's new in 1.84](#whats-new-in-184): the AI sets a course on the game's star map, and answers out loud sooner
- [What's new in 1.83](#whats-new-in-183): the app always closes fully
- [What's new in 1.82](#whats-new-in-182): talk to the AI while you play, any key for every hotkey, a 3D map and crew page in the cockpit
- [What's new in 1.81](#whats-new-in-181): voice alerts no longer skip a shared mission or someone joining
- [What's new in 1.80](#whats-new-in-180): an enemy ship button, saved spots keep their names and can be renamed
- [What's new in 1.79](#whats-new-in-179): no "Too low" warnings on bikes and ground vehicles
- [What's new in 1.78](#whats-new-in-178): voice alerts for armistice zones, SCM and NAV, party invites and shared missions; overlay size sliders
- [What's new in 1.77](#whats-new-in-177): smooth zooming on planets
- [What's new in 1.76](#whats-new-in-176): voice alerts for your party and friend requests
- [What's new in 1.75](#whats-new-in-175): voice alerts for food, water, health and quantum exits
- [What's new in 1.74](#whats-new-in-174): the AI knows what every shop sells, Linux overlay fixes
- [What's new in 1.73](#whats-new-in-173): much lighter, most of all while you play
- [What's new in 1.72](#whats-new-in-172): 24 more voices for the alerts and the AI
- [What's new in 1.71](#whats-new-in-171): resize HUD cards, cards that fit the grid exactly
- [What's new in 1.70](#whats-new-in-170): a grid to line HUD cards up, food, water and the rest of the Health page on the Character card
- [What's new in 1.69](#whats-new-in-169): move HUD cards a pixel at a time with the arrows
- [What's new in 1.68](#whats-new-in-168): the Executive Hangar timer is right again, live from Arkanis
- [What's new in 1.67](#whats-new-in-167): the closest quantum marker on every place, directions from open space, directions that end closer to the place
- [What's new in 1.66](#whats-new-in-166): the Polaris and the Odin as cursor ships, overlay card switches and your own profiles, Deck buttons without the phone link
- [What's new in 1.65](#whats-new-in-165): a Home tab with a timer, calculator and notepad, tabs in their own window, a cockpit window key, feature requests
- [What's new in 1.64](#whats-new-in-164): the Mauler's beam and Stingers, the Firebird's missile storm
- [What's new in 1.63](#whats-new-in-163): every starship cursor is now a real Star Citizen ship
- [What's new in 1.62](#whats-new-in-162): the Discord link on the sign-in screen, the overlay on Wayland fixed
- [What's new in 1.61](#whats-new-in-161): real capital ships as your cursor, Super Donors, 63 themes, Style Studio, Looks
- [What's new in 1.59](#whats-new-in-159): a control deck for your tablet or phone, smoother 3D ships, Low / Medium / High performance
- [What's new in 1.58](#whats-new-in-158): voice alerts with real voices, doors that open, pop out and shoot the 3D ship
- [What's new in 1.57](#whats-new-in-157): the Idris-P's railgun and laser, and the stuck direction marker fixed
- [What's new in 1.56](#whats-new-in-156): the Prospector's mining arm and drill and the Origin 100 series' nose bay in 3D
- [What's new in 1.55](#whats-new-in-155): the guns you fit on the 3D ship, whole gun models, choose your Star Citizen folder, 3D fixes
- [What's new in 1.54](#whats-new-in-154): every ship in 3D in the DPS Calculator (turn, zoom, move), your ship in 3D on the cockpit screens, bubble or quadrant shields for every ship
- [What's new in 1.53](#whats-new-in-153): telemetry cards on the overlay (flight, ship, power, combat, character, contract)
- [What's new in 1.52](#whats-new-in-152): crew locations stay current, Show the overlay on streams and recordings
- [What's new in 1.51](#whats-new-in-151): Linux on Wayland loads again (native by default), Overlay on Wayland as a choice that turns itself off if it can't start
- [What's new in 1.50](#whats-new-in-150): the built-in AI on Linux, the Linux overlay finds the game more often and stays over full-screen games on KDE, start-up says what it waits on, an overlay test button, a whole-screen fallback
- [What's new in 1.49](#whats-new-in-149): the overlay over the game, its hotkeys and the second screen's buttons on Linux
- [What's new in 1.48](#whats-new-in-148): SOS, refinery timers, 30-second location updates, crew directions; overlay layouts and profiles, your own themes, pictures, fonts and sounds, profile cards, dashboard widgets, a quick actions bar, ship paint and weapons, a music player
- [What's new in 1.47](#whats-new-in-147): crew locations on the in-game overlay (Ctrl+Shift+8)
- [What's new in 1.46](#whats-new-in-146): share your location with the crew and get directions to them, clear directions in game (Ctrl+Shift+X)
- [What's new in 1.45](#whats-new-in-145): the crew code from the Discord bot (`/code`), invite codes that last 24 hours
- [What's new in 1.44](#whats-new-in-144): the donor Gunship with a heavy cannon, an alien capital ship enemy, no missiles on the capital ship's left click
- [What's new in 1.43](#whats-new-in-143): share saved spots and HUD pins with the crew, the capital ship's new look and railgun
- [What's new in 1.42](#whats-new-in-142): pick your starship cursor, a capital ship for donors, 5.0 data refresh, Wikelo checked against the game files
- [What's new in 1.41](#whats-new-in-141): pin cheat sheet rows to the HUD (Shift+click in Mining › Cheat sheet); the on-screen scan reader is removed
- [What's new in 1.40](#whats-new-in-140): a Scanner on/off switch, the Scan card stays up, type a bare number into the helper, a You pin on the planet map, bookmarks with directions over the game
- [What's new in 1.39](#whats-new-in-139): the game link on any PC (game in any folder, Linux Wine setups, scaled displays), scan numbers on pale rocks, scan numbers in the Discord bot
- [What's new in 1.38](#whats-new-in-138): what did I scan? Radar signature numbers read off the game screen and named over the game, in the Mining tab and by the AI
- [What's new in 1.37](#whats-new-in-137): a diamond over the game in the direction to fly, a hotkey for each overlay card, Show all, the overlay says how to get directions
- [What's new in 1.36](#whats-new-in-136): every place on the game's star map, all of Nyx mapped, /showlocation in Nyx
- [What's new in 1.35](#whats-new-in-135): the AI navigates: "take me to Jumptown" gives the route and turns on directions over the game
- [What's new in 1.34](#whats-new-in-134): Game link: /showlocation, live game readings, an overlay over the game, a second screen with power pips and buttons, real planet maps
- [What's new in 1.33](#whats-new-in-133): Star Citizen 5.0 live data, Blueprints on 5.0, more ships in the mission picker
- [What's new in 1.32](#whats-new-in-132): reset a forgotten password, change your password
- [What's new in 1.31](#whats-new-in-131): Star Citizen 5.0 data on every tab, 5 new ships
- [What's new in 1.30](#whats-new-in-130): a Mission Control error fixed
- [What's new in 1.29](#whats-new-in-129): a Resources view on the Crafting tab, like SC Crafter's
- [What's new in 1.28](#whats-new-in-128): Mining tab updates from SC Miner again
- [What's new in 1.27](#whats-new-in-127): a Donor Gold theme, and Rainbow RGB cycles faster
- [What's new in 1.25](#whats-new-in-125): a Discord link that never expires
- [What's new in 1.24](#whats-new-in-124): Remove also ends the person's login
- [What's new in 1.23](#whats-new-in-123): sign-in required, shut out old versions
- [What's new in 1.22](#whats-new-in-122): block people who misuse the app, better trade runs
- [What's new in 1.21](#whats-new-in-121): a picture of every ship on the Ships and DPS tabs
- [What's new in 1.20](#whats-new-in-120): the AI reads typos by what you're asking about, aluminum mining spots
- [What's new in 1.19](#whats-new-in-119): Dead Orbit Discord button, the AI is much better at typos
- [What's new in 1.18](#whats-new-in-118): the AI understands spelling mistakes and vague questions
- [What's new in 1.17](#whats-new-in-117): AI price answers fixed ("in game", "blk")
- [What's new in 1.16](#whats-new-in-116): sharper planets, starrise checked against VerseGuide, Bug Reports screen dropdown
- [What's new in 1.15](#whats-new-in-115): Locations tab with a Map and Globe planet view, local time anywhere
- [What's new in 1.14](#whats-new-in-114): Bug Reports tab
- [What's new in 1.13](#whats-new-in-113): updates itself, save a login within 24 hours, Crew Roster Sync, DPS Ordnance and Modules checked against erkul
- [What's new in 1.12](#whats-new-in-112): Captains make missions, only the maker edits them
- [What's new in 1.11](#whats-new-in-111): Executive Hangar ships with drop chances, how to get in
- [What's new in 1.10](#whats-new-in-110): the AI understands many more ways of asking
- [What's new in 1.09](#whats-new-in-109): the AI knows every tab
- [What's new in 1.08](#whats-new-in-108): no more lag next to the game, item answers
- [What's new in 1.07](#whats-new-in-107): Find It tab
- [What's new in 1.06](#whats-new-in-106): easier Discord token paste
- [What's new in 1.05](#whats-new-in-105): Discord bot
- [What's new in 1.04](#whats-new-in-104): voice questions and spoken answers
- [What's new in 1.03](#whats-new-in-103): ranks enforced by the server
- [What's new in 1.02](#whats-new-in-102)
- [Getting started](#getting-started)
- [The screens](#the-screens)
- [Search, the AI and the in-game helper](#search-the-ai-and-the-in-game-helper)
- [Crews, ranks and sync](#crews-ranks-and-sync)
- [Setting up an internet crew (Supabase)](#setting-up-an-internet-crew-supabase)
- [Settings and the look](#settings-and-the-look)
- [Keeping the game data up to date](#keeping-the-game-data-up-to-date)
- [Your data and privacy](#your-data-and-privacy)
- [Keyboard and mouse](#keyboard-and-mouse)
- [For developers](#for-developers)

---

## What's new in 1.92

A Party page for the cockpit, and a fix so your party shows up at all:

- **Fixed: nobody's armor, injuries or gear showed.** Star Citizen 5.0 changed how its log says who you are, so 1.91 couldn't tell who was in your party. Everyone in the party needs 1.92.
- **New Party page in the cockpit (Ctrl+Shift+J):** your whole party across the top with health, hull and shields. Tap someone to see their character, their ship, their injuries and their gear, big.
- **Real armor colors:** characters wear their armor as it looks in the game, and injured parts glow. The colors need Star Citizen on the PC that runs Dead Orbit.
- **Ship damage you can see:** the systems in trouble glow on your party's ships, amber for a warning and red for failing. The game doesn't say which engine or cooler it is, so all of that system's parts glow together.
- **Treated injuries:** tap Treated on your own injury and it clears for your party too, and stays gone after a restart.
- **Who is missing:** people in your party who can't be shown are listed, with what they need to do.
- **Sturdier:** the party is also read from the game's own party markers, so it still works after you restart the game or the app in the middle of a party.

## What's new in 1.91

See what your party is wearing and flying:

- **Cockpit, Crew page:** crew members in your in-game party are listed at the top left. Tap one to see their armor in 3D with any injuries marked, their weapons, tools, MedPens, grenades and magazines, and the ship they're in, or the last one they flew if they're on foot.
- **No setup for the party itself:** Dead Orbit reads who is in your party from the game's own log. You both need 1.91, the game running, and **Show the crew my ship** turned on in the cockpit.
- **What you share:** if you turn on Show the crew my ship, or already have it on, your crew now also gets your in-game name. What you wear and carry is only sent while a crew member is in your party, and the app only shows it to people in that party. Never your money, contracts or crime stat.
- **Ask the AI** "how do I see my party's armor" and it tells you where to look.

## What's new in 1.90

Fixes from a test of the whole app:

- **Small windows:** Events and Supplies fit again, where the right side used to be cut off. On the Gear and Wikelo tabs, the buttons no longer squeeze the name.
- **Phone app:** on Blueprints, the list and the blueprint no longer lie on top of each other. On Locations, the credits no longer cover the text. Find It and Parts show the whole price.
- **Ask the AI "where am I":** it tells you the place, planet and system from your last /showlocation or quantum jump. If it doesn't know yet, it tells you what to type.
- **The AI** now answers "weapons from Wikelo", and the same for his armor, ships and vehicles.

## What's new in 1.89

- **Wikelo and Executive Hangar ships.** 54 special ships are now in the DPS Calculator as ships of their own, each with the parts it really comes with and its special paint. That is every ship and vehicle Wikelo trades (not the ATLS suits), and the nine Executive Hangar ships in each of their builds.
  - Press **Wikelo and Exec Hangar** above the ship list to see them all. Each one lists what it has that the plain ship doesn't, with a button to the plain ship.
  - On the Wikelo tab, a ship's trade has **See the ship**. On the Executive Hangar tab, press a build to open that ship.
  - Swap their parts, save builds and add them to My Fleet like any other ship. The cockpit's Power page counts with their own parts too.
  - **Ask the AI:** "what parts does the Wikelo Asgard come with" or "stealth PYAM Cutlass Black loadout".
- **3D ships load much faster and are lighter on your PC.** On our test PC the Polaris went from 14 to 19 seconds the first time to about 3, and about 1 second after that. A ship shows its paint quickly and then sharpens, and it takes less work to draw. It looks the same as before.
- **Fixed:** some backpacks and a few ship parts showed the wrong colors in 3D.

## What's new in 1.88

- **Ships in their real paints.** The 3D ship in the DPS Calculator now shows its real colors, materials, markings and glass. The new **Paint** list has the paints the game has for that ship, 1,978 across all ships: pick one and the ship wears it, with its guns, turrets, doors and engines. Dead Orbit remembers your pick for each ship.
  - Works with everything the 3D ship already did: open the doors, shoot it, the pop-out window and **Picture**.
  - Prefer the old look? Pick **Plain 3D shape** at the end of the list.
- **Armor in its real colors.** The figure on the Gear tab wears every piece in its own paint and materials.
- **Big ships and doors are more detailed:** the Polaris, the Carrack, the Guardian and a few others looked lumpy up close.
- **The AI knows where to look:** try "show me the gladius paints" or "can I see armor colors in 3D".
- This needs Star Citizen on the same PC: the looks are read from your own game files. The first look at a ship takes a few seconds, later ones are quick. Without the game, and on phones, you still get the pictures.

## What's new in 1.87

- **New Gear tab**, for what you carry and wear on foot. The numbers come from the Star Citizen game files.
  - **Weapons:** 51 handheld guns with their barrels, optics, underbarrels and magazines. See the damage a second at any distance, and the shots and time to kill for each body part against any armor. Compare up to three guns on a chart and save your builds.
  - **Armor:** build a set from 2,678 pieces, or put on a whole matching set with one click. See the protection for each body part, the room, the weight and what it carries. On a PC with Star Citizen you see it on a 3D figure.
  - Time to kill uses 100 health, which is an assumption: change it on the page.
- **Locations has exact categories**, each with a count: Onyx facilities, security posts, jump gateways, aid shelters, mining outposts and more. You can also show only places that have what you need, like refuel, a clinic or shops.
- **Wikelo shows the whole reward** of every trade, the rank it needs and which items are counted in SCU.
- **Exec Hangar ships corrected:** the M80 is in, and the Scorpius, Guardian MX, Meteor and M80 come as one build. New buttons open room maps of the contested zones on the Citizen Starter Guide website.
- **The AI knows all of this:** try "gallant vs p4-ar", "best smg", "how many shots to kill with the gallant against heavy armor" or "onyx facilities in stanton".

## What's new in 1.86

- **Your ship moves on the map while you quantum.** It follows the jump line with the time and distance left, on the Locations system map and on the cockpit's Map page, which zooms out to show the whole jump.
  - If you share your ship, your crew sees it move on their map too, once they have 1.86.
  - The overlay's "Your spot" card says where you are jumping to instead of showing your old spot.
  - Needs **Game Telemetry** on. If the game doesn't name the destination, the app works it out from the distance; when it can't, it shows where the jump began.
- **Power pips match your ship.** The cockpit's Screens and Power pages show how many pips weapons, engines and shields really take on the ship you fly, and the top bar presses the game's own Max key.
  - Quantum drive, radar, life support and every cooler are listed with their pips too. Star Citizen has pip keys only for weapons, engines and shields, so set the others on the ship's own power screen.
  - The numbers are for the ship's stock parts.
- **Locations > Update data works again.** It stopped when one of the sites it reads was down; now it keeps the text and positions it has and updates the rest.

## What's new in 1.85

- **The fastest route, with every stop.** Say "take me to Levski", "fastest route to Lorville" or "quickest way from Area18 to Checkmate", and the AI lists everything to quantum to, in order, including the gateways between systems.
  - If a planet or moon blocks the straight line, it says which one and gives you a stop to get around it.
  - With **Game Telemetry** on it also gives the time, worked out with the drive your ship normally comes with. It doesn't check your quantum fuel.
  - The overlay, the cockpit window and Locations show the stops you have left. Directions now work for stations, gateways and Levski too, not only places on planets and moons.
- **Your location updates by itself after every quantum jump.** Type `/showlocation` once; from then on your spot moves to where each jump took you, through jump points too. Desktop app only.
  - Keep **Game Telemetry** on: with only the game's log, many jumps can't be placed.
  - It puts you at your destination, not at the exact spot, so type `/showlocation` again for the last few kilometers or before you save a bookmark. After a jump to a mission beacon or a party member it asks for `/showlocation`.
- **"Set a course" uses the star map's own names** for stations like CRU-L1 Ambitious Dream Station.
- This is new and hasn't had much time in the live game: if a route or your spot looks wrong, tell us in **Bug Reports**.

## What's new in 1.84

- **The AI sets your course in the game (Windows).** Press **Ctrl+Shift+A** in your ship and say "set a course for Lorville", or type it to the AI. It opens the star map, looks the place up and plans the quantum route, then tells you how it went. Leave the mouse alone for the few seconds it takes; pressing Ctrl+Shift+A again stops it.
  - A place with no quantum marker of its own gets a course to the closest marker, and one in another system to the gateway there.
  - It only clicks and types while Star Citizen is in front and it can see the map's search box, and it says "course set" only once the game's own log confirms the route.
  - This one is brand new: if it stops partway, finish on the map by hand and tell us in **Bug Reports** what it said.
  - "Take me to Lorville" still only shows directions on the overlay.
- **Spoken answers start much sooner while you play.** The first words took over 10 seconds with Star Citizen open; now it is about 1 to 2.

## What's new in 1.83

- **Dead Orbit always closes fully.** Now and then it could stay stuck in the background after you closed it, with no window, which also kept its file locked so it couldn't be replaced or updated. If an older version is stuck like that, end `DeadOrbit.exe` in Task Manager under Details.
- **No more black `ping` window while Dead Orbit updates itself.** It can show one last time while an older version updates to this one.

## What's new in 1.82

- **Talk to the AI while you play.** Press **Ctrl+Shift+A**, wait for the beep and ask your question. It answers out loud and shows the answer on the overlay for a moment, with the game still in front. Press it again to stop it talking.
- **Set any hotkey to any key.** **Settings › Hotkeys** lists them all: click one and press the key you want, alone or with Ctrl, Alt or Shift, or a side button of your mouse (Windows). A letter or number on its own only counts while Star Citizen is in front.
- **Cockpit: a 3D Map.** Stanton, Pyro and Nyx with your ship and your crew's ships as holograms, moving as they fly, and your jump drawn on it. It also shows contract stops in the shortest order, the nearest fuel, repair and clinic, where you last died, and warnings about pirates or quantum snares that the crew sees for an hour. Any spot has a short code you can paste to someone.
- **Cockpit: a Crew page.** Squads, everyone's ship in 3D with hull and shields, and beacons: ask for medical help, backup or a group, and accept or decline who offers. Sharing your ship is off until you press **Show the crew my ship**, and only your crew sees it.
- **Cockpit: On foot, Screens and Power pages.** Your character in the armor you wear with health, injuries and whether the air is breathable; a page of ship screens; and power pips, components and shield sides you change from the app. Shield sides need keys set in the game's own Keybindings first.
- **Damage shows on your ship.** Systems the game reports as damaged or failing glow amber or red on the 3D ship.
- **Voice alerts for injuries** (how bad and where), and for beacons, offers and warnings from the crew.
- **Linux: Deck buttons on KDE Wayland.** They can now find the game's window there; install `kdotool` for it. Not tested on every desktop: tell us if it still says Star Citizen isn't in front.

## What's new in 1.81

- **Voice alerts say everything that happens in your party.** Someone joining and a mission shared at about the same time are both said, one after the other. Missions shared within 15 seconds of the last one used to be skipped.
- A flight warning still goes first, but the party and mission lines that were waiting are said after it instead of being dropped.

## What's new in 1.80

- **Enemy ships have a button at the top,** beside the music player: red while they come, crossed out when they're off. Switched on, the first one is there in about a second.
- **Enemy ships and the alien capital ship are back while Star Citizen runs.** They come while you use the app and are gone when you go back to the game.
- **Fixed: a saved spot lost the name you typed.** In Locations, the name box was emptied every 5 seconds. It keeps your text now, and Enter saves it.
- **Rename a saved spot** with the ✎ button in Saved spots.

## What's new in 1.79

- **No more "Too low" on bikes.** The too low, pull up and sink rate warnings are for ships only now. They stay quiet on hover bikes, cars, rovers and tanks: the voice, the game overlay and the cockpit screens.

## What's new in 1.78

- **New voice alerts:** entering and leaving an armistice zone, switching to SCM or NAV mode, a party invite, and a mission shared with you. SCM and NAV need the Game link; the rest works without it. Turn them on or off in Settings. (Donors get a ruder SCM line.)
- **The game overlay's size sliders resize every card.** Cards you resized by hand, cards with their own size, the heading tape, the hide key hint and the pinned rows used to stay behind. The grid's squares grow and shrink along.
- Pinned rows no longer run off the bottom of the screen under a tall stack of cards.

## What's new in 1.77

- **Zooming in on planets is smooth now.** In the Locations tab, the globe and the flat map are drawn by your graphics card, and only the part you can see. Zoomed all the way in, a frame that took up to 0.8 seconds now takes about 0.02.
- PCs where the graphics card can't be used are much faster too.

## What's new in 1.76

- **Voice alerts for your party and friends.** With voice alerts on, Dead Orbit says when someone joins or leaves your party, when the party is disbanded, and when you get a friend request. It works in all 29 voices, has its own switch (**Party and friends**) in **Settings › Voice alerts**, and doesn't need the Game link: it reads the game's own log file.
- **Fixed:** the Game Log tab now shows players with a space in their name correctly when they join or leave.

## What's new in 1.75

- **Voice alerts for food, water and health.** With voice alerts on and the Game link connected, Dead Orbit speaks up when your water or food drops to 25% ("Hydrate or die!") and when your health goes under 30%. The lines take turns, in all 29 voices, and they have their own switch in **Settings › Voice alerts**.
- **Ten seconds before a quantum exit** it says "Quantum exit in ten seconds.", so you're ready when you drop out.
- **For people who donated:** the food and health lines get rude. Yes, there's swearing. Turn off **Swearing ♥** in the same place for the friendly ones.
- **The AI knows "gps":** ask how it works and it tells you about `/showlocation`.

## What's new in 1.74

- **The AI knows what every shop sells.** Ask "what shields are sold at Orison", "coolers at Area 18", "what does Cousin Crow's sell", "which shops sell quantum drives" or "does CenterMass have the FR-76". It works for shops, cities, stations, planets and whole systems, with prices, and for armor, guns, clothes, food and medical items too. Add a size, grade or budget ("size 2 shields at Orison", "laser repeaters in CenterMass under 20k"), and follow up with "what about coolers?" or "and at Area 18?". If a place doesn't sell something, it names the nearest ones that do.
- **S1 to S10 mean size 1 to size 10** wherever you ask the AI, however you write it: "best S3 gun", "s 3 cooler", "which ships have S10 guns", "what does S5 mean".
- **Linux: the fixes from Linux Experimental 1 and 2 are now in the normal version.** On KDE Plasma with Wayland the game's window is found through **kdotool** (install it if the overlay doesn't find the game), the overlay goes to the screen the game is on even when your screens use different scales, and it never blocks your clicks. The overlay's 10 second test shows on the game's screen.

## What's new in 1.73

- **Much lighter while you play.** While Star Citizen runs, Dead Orbit draws as little as it can: the background, moving parts and Rainbow RGB stand still, glows are off and enemy ships stay away. In our test the open app went from about 40% of one processor core to about 2%. It goes back to normal when you close the game. To switch it off: Settings › Display & Controls › Go easy while Star Citizen runs.
- **Fixed: the starship cursor kept drawing after the mouse stopped,** for up to 24 seconds on a 240 Hz screen. It now parks in about 2 seconds, and only redraws the part of the window it flies over.
- **Lighter overlay.** Cards are redrawn only when something on them changes, and a flashing light no longer keeps the overlay busy at the full speed of your screen.
- **Less memory.** The AI loads when a question needs it and leaves after 10 quiet minutes. That first answer can take a few seconds longer.
- **Lighter without the game too:** the open app uses roughly a third less of the processor.

## What's new in 1.72

- **24 more voices.** Settings › Voice alerts now has every English voice of Kokoro (free, Apache 2.0) next to Atlas: 29 to pick from, American and British, men and women. Click a name to pick it and hear it.
- **For the alerts and the AI.** In the desktop app the voice you pick also reads the AI's answers aloud, made on your own computer. The phone app has the new voices for its alerts and only loads the lines it plays.
- **Fixed:** some longer spoken lines, like "Mission countdown. Twenty-four hours to launch", came out in Windows' own voice instead of the one you picked.

## What's new in 1.71

- **Resize your HUD cards.** In **Settings › Game Overlay Look**, drag a card's bottom right corner, or press **Resize** and use the arrows. The words grow and shrink with the card, and **Usual size** puts it back. Pinned rows and the hide key hint follow their width.
- **Cards fill whole grid squares.** With the grid and **Snap into line** on, a card you placed has all its sides on the grid lines and can sit exactly in the middle of the screen. Before, cards were a little narrower than the squares and never quite lined up.
- **What you see in Settings is what shows over the game.** While you move or resize a card, every card you have switched on shows over the game at the same place and size as on the little screen, also the ones with nothing to say yet.

## What's new in 1.70

- **A grid to line your HUD cards up.** In **Settings › Game Overlay Look**, pick a **Small, Medium or Large** grid. A dragged card snaps to it, and into line with the other cards, the screen's edges and its middle (hold **Alt** to drag freely). The grid shows over the game too while you move a card, and the arrows can go **1 square** at a time.
- **Line up my cards.** One click puts every card you moved on the grid in straight columns, with room for each one to fill up once you're in a ship. **Undo** puts them back.
- **The Character card shows your mobiGlas Health page:** health, oxygen, food, water, heart rate, body temperature, drug level, radiation, air, outside temperature, gravity and pressure, also on **Compact** cards, which used to hide food and water. The game doesn't send the lists of conditions and active drugs.
- **The little screen in Game Overlay Look is drawn to scale.** It follows the real size and place of each card over your game. On ultrawide screens the cards were drawn too wide and on top of each other.
- **The "Ctrl+Shift+N hides" hint can be moved** like any card.
- **Fixed:** a bar between 15% and 35% could jump to the middle of the screen and blink. A card near the edge that grows stays on the screen.

## What's new in 1.69

- **Move your HUD cards a pixel at a time.** In **Settings › Game Overlay Look**, click a card (or drag it roughly into place), then use the new **arrow buttons** or your keyboard's **arrow keys**: 1, 5 or 20 pixels a press, 10 times as far with Shift held. Hold an arrow to keep moving. The card's exact position is shown, so you can line cards up.
- **See it move over the game.** The overlay stays up over Star Citizen while you do it, with a dashed outline around the card you're moving, even when that card has nothing to show right now.
- The moves are in Settings and not in the game because Star Citizen steers your ship with the arrow keys.

## What's new in 1.68

- **The Executive Hangar timer is right again.** It was about an hour off since Star Citizen 5.0, because the site it came from hadn't updated since November. It now comes live from **Arkanis** (exec.arkanis.cc), which keeps up with patches and server restarts: the lights, the countdowns, the next openings, the alerts and the AI all follow it.
- **On the phone app and the Discord bot too.** Both now read the live time; before, they could only use the last known one.
- The old saved time is dropped by itself. If you set the timer yourself, yours counts until a newer server restart is known, or until you press **Resync**.

## What's new in 1.67

- **The closest quantum marker stands out.** On the card of a place you can't quantum to, the closest place you can quantum to comes first, in **purple** with a ⌖. Most of the time it wasn't on the card at all before.
- **Directions from open space.** Set directions anywhere and the overlay, the cockpit screens and Locations say which marker to quantum to, then how far and which way to fly from there. Far away or in orbit, they say when a marker is the quicker way.
- **Directions that end closer to the place.** With **Game Telemetry** on, your `/showlocation` is timed by the game's own clock, not your PC's: planets turn, so a clock two seconds off put you over a kilometre away on Hurston. The estimate while you fly is more exact too.
- **A fresh fix when it matters.** After quantum travel, and for the last few kilometres, the directions ask for a new `/showlocation` instead of pointing from an old spot or saying "You're there" too early.
- **See how exact it is.** Type `/showlocation` at a named place and Locations › Game link shows how far you are from that place on the map.
- **Fixed:** in open space, Dead Orbit could think you were in another star system.

## What's new in 1.66

- **Two new capital ships as your cursor,** in Settings › Display & Controls › Starship. The **Polaris** is free for everyone: the real ship from your own Star Citizen files, with four turrets and eight torpedoes on right-click. The **Odin** is for donors (♥): two triple turrets, ten torpedoes, nose beams on **middle-click** that you can sweep across the enemies, and two **F8A Lightnings** flying beside it. It isn't in the game yet, so it is Dead Orbit's own drawing after the concept pictures.
- **Choose your overlay cards in Settings.** Settings › Game Overlay Look has a switch for every card now.
- **Your own overlay profiles.** Switch on the cards you want, type a name and press Enter or **Save as a profile**. Saving with the same name again updates it.
- **Deck buttons without the phone link.** The **Buttons** switch in Settings › Game link always shows, and works with only a cockpit window open. Clicking a button there hands the keyboard back to the game before the key is pressed.
- **Tabs keep what you type.** When crew data arrived, some tabs drew themselves again, which could wipe what you were typing or jump to the top. They stay put now, Settings, Trade and the Crew Roster included.

## What's new in 1.65

This version was built from a crew member's list of requests.

- **Home.** A new first tab made of cards: buttons for the cockpit window, the AI and the in-game helper, the game's live readings, the newest lines of your game log, the next mission, who's online, and a button for every tab. **Edit layout** lets you drag cards around, change how wide they are, take them off and add others. To open Dead Orbit on it, pick Home under Settings › Tab Bar › Open on start.
- **Tools on Home.** A **timer** (type `10m` or `1h 30m`, or press 5, 10, 15, 30 minutes or 1 hour; it tells you over the game too), a **calculator** (`96 * 1,450 - 12%`, `1.5m + 250k`, `15% of 200`) and a **notepad** that saves as you type, only on your PC. "Set a timer for 20 minutes" in the AI starts one here.
- **Any tab in its own window.** Right-click a tab and pick **Open in its own window**, Ctrl+click it, or press ⧉ next to it on Home. Each window remembers where you put it.
- **A key for the cockpit window.** **Ctrl+Shift+J**, also in the game, opens a cockpit window; press it again for another one. Change it in Settings › Game link › Hotkeys for each card.
- **Game link settings are in Settings now.** The overlay, its cards and hotkeys, the Linux choices, the phone link and its buttons moved from Locations › Game link to **Settings › Game link**. Your live readings, your spot and directions stay in Locations.
- **Ask for a feature.** Bug Reports has a **Request a feature** button, and a list of what the crew asked for.

## What's new in 1.64

- **No more little ships following every cursor.** The drone wingmen are gone. **F8A Lightnings** follow the **Javelin** and the **Bengal**, and the other ships fly alone, except the Mauler with its Stingers. The orbs that circle your ship are still there for donors, on any ship.
- **The Mauler is bigger,** in a lighter colour and with its real turrets. Two Vanduul **Stingers** fly beside it, and **middle-click** fires its **Annihilator**: a beam that burns for over a second and that you can sweep across the enemies.
- **The Sabre Firebird fires all 24 of its missiles at once** on **middle-click**. The orange glow round it, which looked like a diamond, is gone.
- **Settings › Style Studio › Escort** picks how many fighters fly with those three ships: two, four (donors) or six (Super Donors).

## What's new in 1.63

- **Every starship cursor is now a real ship.** For everyone: the **Avenger**, **Razor**, **F8C Lightning**, **Meteor**, **Corsair** and **Eclipse**. For donors: the **Inferno** (was the Gunship), **Idris-P** (was the Capital ship, same paint job), **Sabre Firebird** (was the Firebird) and **Mauler** (was the Crystal ship). The ship you had picked changes to its new one by itself.
- **They come from your own game files,** with their guns on, so nothing of the game comes with Dead Orbit. Phones and computers without Star Citizen show our own simpler drawing.
- **The Bengal flies with F8A Lightnings** now, also with a bigger squadron.
- **The Stealth wing is gone.** If you flew it, you now have the Avenger.

## What's new in 1.62

- **No invite code yet?** The sign-in screen, on the computer and the phone, now has a **Join the Discord** button. Type `/code` in the Dead Orbit Discord and the bot sends you a code only you can see.
- **Linux on Wayland: "Overlay on Wayland" no longer crashes the app.** The choice reached only the graphics part of the app, which then crashed over and over with no window. Dead Orbit now starts itself again on XWayland, so `--ozone-platform=x11` by hand is no longer needed.
- **Linux: clicks go through the overlay to the game again** after it is shown, moved or resized. (The Linux fixes are not tried on a real Linux PC yet.)

## What's new in 1.61

- **Real capital ships as your cursor.** The donor Capital ship is now the real Idris-M, in the same charcoal paint with tiger stripes and the shark mouth. It's drawn from your own Star Citizen files, so nothing of the game comes with Dead Orbit; without the game on that device you see our own drawing.
- **Super Donors (★),** a level above Donor: fly the **Javelin** or the **Bengal**, lead six wingmen, and get the Fleet battle background, two themes, two looks, white gold lasers, torpedo explosions and a Fleet Admiral profile card.
- **63 themes and 18 backgrounds.** Dark, Red, Blue, Yellow, Green and High Contrast, and the Stars, Planet and My picture backgrounds, are for everyone. The special ones are for people who donated. If you used one of those without the Donor switch, you get the basic colour nearest to it. Your own themes and accent colour stay free.
- **Style Studio:** over 40 options for panels, buttons, text, stars, the mouse, your starship and sounds.
- **Looks:** ready-made looks that change everything in one press. Save your own, share them with a `DORB-LOOK:` code, or press **Surprise me**.
- **Three new starships for everyone** (Racer, Saucer, Bomber) and two for donors (Firebird, Crystal ship); more fonts, paints, lasers, explosions, banners, frames and name colours.
- **Only an Administrator can make someone a Donor or Super Donor,** and only an Administrator can make another Administrator. The crew server checks it, so a changed copy of the app can't unlock anything for itself on the crew. **Hosts: run the setup SQL again** (or just its short "Donor and Super Donor" part).

## What's new in 1.60

- **Ask AI speaks in your voice:** answers are read in the voice and volume picked in **Settings → Voice alerts** (Emma, Heart, George, Michael or Atlas), in the main window and the in-game helper. It's made on your own computer and works offline. The speaker under an answer shows when it's getting ready; click it again to stop. The phone app keeps the phone's own voice.
- **Always up front** (Locations › **Game link** › Overlay over the game): the HUD stays on top of every window, also when Star Citizen isn't the window in front.
- **My layout** on the second screen: a page you put together yourself. Press **Edit layout** and add anything the HUD shows, any single reading, the 3D ship or the game's buttons; drag to move, pull the corner to resize. Start from Flying, Mining, Combat or the HUD's cards, make up to four, and **⛶** hides the bars so only your layout stays (Esc brings them back). It's kept on your PC, so a cockpit window, a tablet and a phone all show the same.
- **Pinned minerals on the second screen:** what you pin in Mining › Cheat sheet shows on its new **Mining** page, beside the other pages, and in My layout.
- Enemy ships keep their own colours when you paint your starship.

## What's new in 1.59

- **A control deck on the second screen.** The first page on your tablet, phone or other PC now has your gauges on the left, your ship in its shield in the middle, and big buttons on the right. The buttons come in groups: Flight, Combat, Landing, Power, Mining, Salvage and On foot. They light up when the game says something is on. It takes the place of the Controls page.
- **Favorites.** Hold a button to add it, or press **Edit** to pick and reorder them. Every screen shares the list.
- **Scan to connect.** Locations › Game link shows a QR code for the second screen: point your phone or tablet's camera at it.
- **33 new buttons**, among them mining consumables, salvage beams and heads, docking, helmet, flashlight and inventory. The keys are Star Citizen 5.0's own, or yours if you changed them. A few actions have no key in the game until you set one (doors, guns mode, missile mode and others); those buttons say so.
- Fixed: the mining mode button missed your own key, because 5.0 renamed that action.
- **The ship on the cockpit screens is easier to see**: solid instead of see-through, with its shield as a thin rim round it.
- **Smoother 3D ships.** They turn at up to 120 frames a second while you drag them (it was 30) and use nothing when they stand still. Shooting and pointing at doors is quicker too.
- **Performance setting** in Settings › Display & Controls: **Low**, **Medium**, **High**, or **Auto**, which picks one for your PC. Low is for weak PCs: no glows, moving parts stand still, simpler 3D ships.
- The app's moving parts take much less of your PC on every level, and the DPS Calculator's ship list no longer holds things up.

## What's new in 1.58

- **Voice alerts in the app, with real voices.** Settings › Font & Sounds › Voice alerts: pick Emma, Heart, George, Michael or Atlas (Dead Orbit's own deep ship AI voice), and Dead Orbit says flight warnings (pull up, hull critical, shields down, low oxygen, arrived; needs the Game link), mission countdowns, SOS calls, crew messages, finished refinery orders and the Executive Hangar opening. Each kind can be switched off. The cockpit screens use the same voice. Off until you switch it on.
- **Mute them any time**: the speaker in the top bar, or **Ctrl+Shift+M** in game. It mutes the cockpit screens too.
- **Doors, ramps and hangars on the 3D ships are closed, and open.** They were holes you could see through. Click one to open it, or use **Open doors** for all of them; they move the way they do in the game.
- **Pop out the 3D ship** into its own window, next to the one in the calculator. It follows every part you swap, can stay in front, and remembers its place.
- **Shoot the 3D ship.** Press **Shoot** and fire with your cursor: the shield goes first, side by side on ships with quadrant shields, then the hull scorches and the ship blows up. It takes its own guns' damage, sped up or slowed down so it lasts about 8 seconds.
- **The parts in the Idris-P's size 10 nose slot show on the 3D ship**: the laser, the railgun and the torpedo launcher.
- The cockpit screens' Crew panel and refinery timers were always empty. They work now.

## What's new in 1.57

- **The Idris-P's size 10 nose slot takes the railgun and the laser** (Destroyer Mass Driver, Exodus-10 Laser Beam) as well as the "Hammerfall" torpedo launcher, the same three as on erkul. "Fixed S10 Mount" on both Idrises lists those guns too; it was empty. A slot that takes a few different kinds of part now opens on all of them.
- **The direction marker no longer gets stuck on screen**: after you left the planet, or cleared the directions, the last place's marker could stay at the edge of the game (often bottom left).
- Settings no longer shows the **Restart now** and **Remove token** buttons when there is nothing to restart or remove.

## What's new in 1.56

- **The Prospector's mining arm and drill show on the 3D ship**, held out as when you mine, with the mining head you fit on the end.
- The Origin 100i, 125a and 135c have their nose missile bay with its doors, which was a hole in the hull in 1.55. The missiles stay behind the closed doors, as in the game.
- The size 3 bomb rack shows too.
- The ROC's mining head was already there in 1.55 (the notes said it wasn't); now it is the one you swapped in.

## What's new in 1.55

- **The guns you fit show on the 3D ship.** The DPS Calculator's 3D ship now carries your real loadout: guns, gimbals, turrets, missiles and racks, mining and salvage heads and modules, each on its own mount. Swap one and the new part appears on the ship, glowing for a moment (even through the hull) so you can see where it went. **Parts** hides them. Like the ships, they come from your own Star Citizen files.
- **Every gun is the game's own model.** Guns the game builds from pieces have all of them (body, barrel, firing mechanism, power unit, vent), left and right mounts get their own model where the game has one, and parts are drawn at the game's size.
- Ships whose wings or arms are separate pieces in the game (the Merlin, the Vulture, the MOLE and others) now have them.
- Fixed: small ships such as the Dragonfly and Nox, and small pieces on others, were squashed in 1.54.
- Fixed: the outlines on the 3D ships were missing in 1.54, on the cockpit screens too. The underside is lit better.
- **Settings › Star Citizen Folder.** If Dead Orbit doesn't find the game by itself, choose the folder or paste its path. Any folder with the game in it works; on Linux your Wine prefix is enough (Lutris, Bottles, Steam, the LUG helper). The 3D ship, Game Log, Game Telemetry and your key bindings all use it.
- Not shown yet: the mining head on the Prospector and ROC, and the missiles inside the Origin 100 series' bay.

## What's new in 1.54

- **Your ship in 3D on the cockpit screens.** The hologram is now the real ship, turning inside a 3D shield. Each shield face glows by how strong it is, flashes when it's hit and goes dark when it's down; the ship turns amber and then red as the hull goes. Drag it to look from any side. Dead Orbit reads the ship's shape from your own Star Citizen files on your PC (it only reads them, and no models come with Dead Orbit) and keeps it for next time. Works on the phone and tablet screens too. A ship it can't read keeps the picture.
- **Bubble or quadrant shields, for every ship.** The 3D ship wears the shield it really has: one bubble round the whole ship (180 ships and vehicles), or a separate shield for each side (41 big ships). The DPS Calculator shows it as Face type under Shield HP and in Compare, and the AI answers things like "what type of shield does the Carrack have" and "which ships have quadrant shields".
- **Every ship in 3D in the DPS Calculator.** Pick a ship and look it over: drag to turn it, use the wheel (or pinch) to zoom right in on a turret or an engine, and drag with the right button to move along the hull. **Big** gives it the whole window, **Shield** and **Spin** switch those on and off, double click starts over, and **Picture** brings the photo back. The shapes come from your own Star Citizen files in more detail than the cockpit screens use, so it needs the game on that PC; the phone app keeps the pictures. It shows the hull, not the guns you fit.

## What's new in 1.53

- **Telemetry cards on the overlay.** Everything the second screen shows can now sit over the game too, next to your spot, the directions, the diamond and the heading tape: **Flight** (speed, heading, height above ground, altitude, vertical speed, G, boost, hydrogen and quantum fuel, gear, coupled, cruise and the other modes), **Ship** (hull, shields and their faces, warning lights), **Power** (every system on or off), **Combat** (weapons preset, master mode, decoys and noise, each weapon ready or not), **Character** (health, oxygen, food, water, temperature, aUEC, crime stat) and **Contract** (your tracked contract, its objective, progress and time left). They're off until you turn them on in **Locations › Game link › Telemetry cards**, with **Show all**, a card hotkey, or the ready-made **Full telemetry** profile (Settings › Game Overlay Look). Each can be moved and styled like the other cards.
- When many cards are on, the stack goes on in a second column instead of running off the screen.
- **Cockpit screens, new look.** The second screen is now a cockpit dashboard: tabs along the top, big readings with icons and scaled bars, and a panel down the right with your **status** (where, zone, air, ship, aUEC), your **crew** (who's sharing where they are, how far and which way, SOS calls) with your refinery timers, and an **event log** (quantum jumps, landing, gear, damage, shields, zones, contract steps, aUEC in and out, crime stat). The line along the bottom says ALL SYSTEMS NOMINAL or the worst thing going on (PULL UP, HULL CRITICAL, SHIELDS DOWN, LOW OXYGEN, CREW SOS). New **On foot**, **GPS** and **Crew** pages; the older looks are still under the look button.
- **Ship hologram.** The cockpit's Ship page (and the top of its right-hand panel) shows your ship as a hologram: its picture turning slowly inside its shield bubble, each shield face lit by how strong it is, with hull and shields beside it; it turns amber when the hull is damaged and flashes red when it's critical.
- **Every data tab checked against Star Citizen 5.0** (LIVE build 13468618, the same build as the game files): trade prices, items, parts, ship shops, crafting, blueprints, ships and places refreshed; **5 new Wikelo trades** found in the 5.0 game files (Pitbull No Bark, Ironclad Work Harder, Ironclad Fight Better, Tiburon? You want?, Starlite Shine Brighter) and 4 corrected.
- **Spoken alerts** on the cockpit screens: switch on **Voice** in its top bar for pull up, hull critical, shields down, low oxygen, low health, crime stat and crew SOS.
- **Open cockpit window** (Locations › Game link): the cockpit in a window of its own on any screen of this PC, nothing on your network needed or able to see it. Right-click a tab (or press ⧉) to give that page a window of its own: Flight on one screen, Crew and the log on another.

## What's new in 1.52

- **Crew locations stay current.** When a crew member's shared location moved on (a new /showlocation, or every 30 s with tracking), your copy got the update but Locations › Crew, the map pin and the overlay's Crew card kept showing where they were first seen. They update now, and a location that's taken down disappears right away.
- **Show the overlay on streams.** **Locations › Game link › Show on streams and recordings**: off (as before), Windows leaves the overlay out of screen shares, recordings and screenshots, so viewers don't see your spot or the crew's; on, they see it like you do.

## What's new in 1.51

- **Linux on Wayland: the window loads again.** On some Wayland desktops (a KDE Plasma PC in 1.49 and 1.50) Dead Orbit's window couldn't draw on XWayland and never got past the loading screen. On Wayland it now runs natively by default.
- **Overlay on Wayland** (Locations › Game link, Wayland desktops): the overlay needs Dead Orbit on XWayland, so it is a choice that restarts the app. If the window doesn't start within 25 seconds there, Dead Orbit turns it off by itself, starts natively again and says so.
- Hotkeys on native Wayland go through the desktop's global shortcuts portal.

## What's new in 1.50

- **The built-in AI on Linux.** The Linux download now has the part that runs the AI model, so the assistant (Ctrl+K, the in-game helper and voice questions) reads questions by meaning on Linux too, not only by their wording.
- **Linux overlay: finds the game more often.** Dead Orbit now also recognises Star Citizen by its program (StarCitizen.exe) when the window has an unexpected name or class, as some Lutris and Wine setups give it, and works with window managers that don't say which window is in front.
- **Linux, KDE Plasma: the overlay stays over a full-screen game.** KDE keeps a full-screen window (Star Citizen in Borderless counts) above "always on top" windows, so the overlay could be hidden behind the game. It is now marked as an on-screen display, which KDE keeps on top.
- **Start-up never just spins.** If Dead Orbit takes more than a few seconds to start, the loading screen says which step it is waiting on, and an error shows on screen with **Try again**. The steps and any page errors also go to the terminal and the log, so a player can send what went wrong.
- **Overlay test button.** **Locations › Game link › Test: show it for 10 s** shows the overlay over your main screen for 10 seconds, game or not. If you see it, drawing works; if it still doesn't show over the game, Dead Orbit isn't finding the game's window. On Windows and Linux.
- **Linux: which window was in front.** Under "On Linux" in Game link, Dead Orbit says which window it saw in front last and whether that was Star Citizen. Its log says the same.
- **Linux: "Can't find the game? Show it over the whole main screen while the game runs."** A fallback in Game link: the overlay covers your main screen whenever Game Telemetry says the game is running.
- Dead Orbit 1.13 and later on Windows update themselves to 1.50. No crew server SQL.

## What's new in 1.49

- **The overlay over the game now works on Linux.** It follows Star Citizen's window on X11 and on Wayland desktops (Dead Orbit runs on XWayland there, like the game does under Wine / Proton), with every card, the diamond, pinned rows and overlay profiles. Steam Deck Game Mode: best effort.
- **HUD hotkeys on Linux:** hide / show, each card's key, bookmarks, Clear directions, SOS and Next overlay profile, while the game is in front.
- **Second-screen buttons on Linux:** they press your game keys with xdotool, only while Star Citizen is in front.
- **What Linux players need:** the X11 tools `xprop` and `xwininfo`, plus `xdotool` for the second screen's buttons, and the game in Borderless or Windowed mode:
  - Ubuntu, Mint or Debian: `sudo apt install x11-utils xdotool`
  - Fedora: `sudo dnf install xprop xwininfo xdotool`
  - Arch: `sudo pacman -S xorg-xprop xorg-xwininfo xdotool`
  - If a tool is missing, **Locations › Game link** says which one.
- Dead Orbit 1.13 and later on Windows update themselves to 1.49. No crew server SQL.

## What's new in 1.48

**Crew tools**
- **Keep my location updated.** In **Locations › Crew**, turn on automatic updates and your shared spot follows you every 30 seconds after your last /showlocation, while you're on a planet or moon. You never have to type in game chat for it.
- **SOS.** One button (or "send an SOS" to the AI) tells the whole crew you need help, with where you are. It shows as a red card over the game and a red pin on the map for 30 minutes, with directions to you. "I'm OK" cancels it. **Ctrl+Shift+H** shows or hides the SOS card in game.
- **Send directions to the crew.** Squad Leaders and up can send the route they're on to everyone (📢 Send to crew). Turn on **Follow crew directions** to get them over the game automatically.
- **Refinery timers.** **Mining › Refinery timers**, or say "refinery timer 2h 30m at ARC-L1 for gold" to the AI. You get a sound and a note over the game when one is done. **Ctrl+Shift+9** shows or hides the Timers card.

**Make it yours**
- **Game overlay look.** In **Settings › Game Overlay Look**, drag cards anywhere over the game, give each card its own colour, see-through, size or compact look, and save profiles (Mining, Combat and Hauling are ready-made). **Ctrl+Shift+K** switches profile in game.
- **Make your own theme** and share it with a `DORB-THEME:` code. Donor themes can't be copied.
- **My picture:** your own background picture, with blur and darkness sliders.
- **Fonts:** Sci-fi, Clean, or Large text. **A sound for each alert:** countdowns, SOS calls, refinery timers, Comms messages.
- **Profile card:** a banner, what you do, favourite ship, a status line, a name colour, a badge you earned (rank, donor, missions, bug reports, duels, founder), and your own map pin icon and colour. It shows on the Crew Roster, in Comms and on the map.
- **Dashboard widgets:** next mission, refinery timers, crew online, SOS calls, best trade run and a clock. **⚙ Customize** picks, orders or hides them.
- **Quick actions bar** in the top bar: SOS, Share, Timer, AI, Bookmark, Overlay, Clear directions, Search. Pick yours in **Settings › Tab Bar**.
- **Starship paint and weapons:** paint schemes or your own hull and trim colours, a laser colour, and four explosion styles (Classic fire, Plasma, Firework, Nova).
- **Music player** in the top bar: ⏮ ▶/⏸ ⏭ and the song name. Click the name for your song list, volume, repeat, and **＋ Add songs** (OGG, MP3, M4A, WAV, FLAC). Songs you add stay on your PC; the app never uploads them, and it never starts playing by itself. Desktop app only.
- **Donor Gold and Rainbow RGB** paints, lasers and name colours are for people who donated, like the donor themes. An Administrator turns it on for you.

Dead Orbit 1.13 and later on Windows update themselves to 1.48. No crew server SQL.

## What's new in 1.47

- **Crew locations over the game.** The overlay has a new **Crew** card listing everyone in the crew who is sharing their location. On the same planet or moon as you, it shows how far away they are and which way (for example "68.4 km · 26° NE"), and in a ship which way to turn; otherwise where they are ("on microTech", or "in space · 12 km from Port Tressler"), and how long ago they sent it. It updates when someone types /showlocation again.
- Turn it on or off with **Ctrl+Shift+8** in game, the **Show crew locations over the game** button in **Locations › Crew**, or the **Crew** button in **Locations › Game link** (change its key under Hotkeys there). It's on by default and only appears when someone is sharing.
- Dead Orbit 1.13 and later on Windows update themselves to 1.47. No crew server SQL.

## What's new in 1.46

- **Share your location with the crew.** In **Locations › Crew**, press **📡 Share my location** (desktop app). While it's on, every time you type **/showlocation** in the game chat, the crew sees where you are under **Crew locations** (planet or moon, latitude and longitude, local time, or "in space" and how far from what) and as a cyan pin with your name on the planet map. Press it again or **✕** to stop. A location stops showing 6 hours after the last /showlocation. The phone app shows the crew's locations too.
- **Get directions to a crew member.** Press **➤** on their row for directions to them over the game (in space: to the marker they're at), click the row to see them on the map, or **★** to save their spot. Or ask the AI or the helper: "where is Sam", "take me to Sam", "where is the crew".
- **Clear directions.** Press **Ctrl+Shift+X** in game to clear the directions (change the key in Locations › Game link › Hotkeys). They also clear by themselves a minute after you arrive, the top of Locations shows where you're headed with a **✕ Clear directions** button, and the AI understands "cancel the waypoint", "remove the route", "I made it" and more.
- Dead Orbit 1.13 and later on Windows update themselves to 1.46. No crew server SQL this time.

## What's new in 1.45

- **Get the crew code from Discord.** In the [Dead Orbit Discord](https://discord.gg/G2WUBvhUda), type **`/code`** (or `/ask invite code`) and the Dead Orbit bot gives you the code to join the crew in the app. Only you see the reply, and it's only given out in the Dead Orbit server.
- **Invite codes last 24 hours.** After that the crew server makes a new one by itself, and an old code is refused with a note to ask for a new one. Crew members already on the crew are never affected, and their apps pick up the new code by themselves. **Crew Roster → Generate invite code** now shows when the code stops working; a code with less than an hour left is replaced when you hand it out.
- Dead Orbit 1.13 and later on Windows update themselves to 1.45. **Crew server SQL:** already run on the Dead Orbit crew server. Other crews run the setup SQL again (Settings → Internet Crew Link → **Copy setup SQL**, then paste it in Supabase's SQL Editor) to get 24-hour codes.

## What's new in 1.44

- **A second donor ship: the Gunship.** It's dark grey and angular, with red trim on layered blade wings, a light grey middle section and a heavy cannon along its side. Left-click fires its four red cannons together, right-click looses four lock-on missiles, and **middle-click** fires the **heavy cannon**: one big tracer shell that explodes on the first enemy it hits, or where you point. Pick it in **Settings → Display & Controls → Starship**; it comes with the donor themes.
- **The capital ship's left click no longer fires missiles.** It's just the turret broadside now; right-click still looses the eight-missile salvo, and middle-click the railgun.
- **An alien capital ship can appear.** Now and then, instead of raiders, a huge alien warship crosses the screen slowly: a long gunmetal hull with two curved tusks, a bladed prow, long raked blades, a spiked dome turret and a cluster of huge red engines. It fires volleys at your ship (harmless, like the raiders') and launches raiders. It takes 40 hits of armour, shown in a bar above it: a laser does 1, a missile 3, and a railgun slug or a heavy shell 6. Destroying it counts as 10 kills. **Settings → Enemy ships** turns all enemies off.
- Dead Orbit 1.13 and later on Windows update themselves to 1.44. No crew server SQL this time.

## What's new in 1.43

- **Share spots with the crew.** In **Locations › Saved spots**, press **⇪** on a saved spot and everyone in the crew sees it under **Shared with the crew**, and as a gold pin on the planet map. Each one has **➤** for directions over the game and **★** to save it to your own spots, so it also works with the in-game bookmark keys. Use it to agree where to meet, or to mark a cave, a wreck or a good rock.
- **Share pins.** In **Mining › Cheat sheet**, pin rows with Shift+click, then press **Share with the crew**. Others see them under **Pins shared with the crew** and press **Pin these** to put the same ones over their game.
- The **✕** takes a share down: your own, or anyone's if you can moderate Comms. Shares travel with the crew's chat, so they work online and over LAN. No crew server SQL is needed.
- **The capital ship has a new look and a railgun.** It's a charcoal warship with grey tiger stripes, tan trim and a shark mouth on the nose. **Middle-click** charges the twin rails down its nose and fires one big shot: a white-hot, blue-violet beam that destroys every enemy along it and explodes where you point.
- **Twin boom is gone** from the starship cursors. If you picked it, you fly the Fighter now.
- Dead Orbit 1.13 and later on Windows update themselves to 1.43.

## What's new in 1.42

- **Pick your starship cursor.** **Settings → Display & Controls → Starship** has a picture of each ship: **Fighter**, **Interceptor** (needle nose, fast nose guns), **Heavy fighter** (four cannons fire together), **Stealth wing** and **Twin boom**.
- **A capital ship for donors.** Eight turrets that swing toward the target fire a rippling broadside on every click, along with two missiles. Holding the button keeps three turrets firing, and right-click looses a salvo of eight missiles, each locking onto a different enemy. It comes with the donor themes (an Administrator turns them on in Crew Roster).
- **Star Citizen 5.0 data refreshed.** Every source was checked again; ships, parts, DPS, mining and crafting were already on the installed game build (5.0.0, 13468618). Prices and stock are new, and the wiki ship list works again (263 vehicles).
- **Wikelo checked against the game files.** Dead Orbit reads Wikelo's contracts from your own Star Citizen files. 68 of Citadel's trades match the game exactly, and 4 are corrected: Clipper Fight Now wants Metamaterial Test #146 and gives +100 reputation, Extra Special Wolf wants #152, and two titles were renamed. 5 trades new in 5.0 are added: **Pitbull No Bark**, **Ironclad Work Harder**, **Ironclad Fight Better**, **Tiburon? You want?** and **Starlite Shine Brighter**.
- Dead Orbit 1.13 and later on Windows update themselves to 1.42. No crew server SQL this time.

## What's new in 1.41

- **Pin things to the HUD.** In **Mining › Cheat sheet**, **Shift+click** any row (an ore's radar signatures for 1–6 rocks, the ROC / hand / salvage signatures, an event minable) and it's pinned over the game on the right side of the screen, so what you're looking for is always there. Shift+click again to unpin, **Clear pins** removes them all, and **Ctrl+Shift+P** hides or shows them in game. Up to 10 pins; they stay until you unpin them.
- **The on-screen scan reader is gone.** The game's ping numbers are too small for Windows to read reliably, so pins replace it. Typing a number still works everywhere: **Mining › What did I scan?**, the in-game helper (just type **3385**), the AI and the Discord bot.
- Dead Orbit 1.13 and later on Windows update themselves to 1.41. No crew server SQL this time.

## What's new in 1.40

- **A Scanner switch.** Turn the scanner on in **Locations › Game link** (or press **Ctrl+Shift+9** in game, again to turn it off). While it's on, Dead Orbit reads the game screen every 2 seconds for signature numbers, in any mode, and the overlay's **Scan card stays up** until you turn it off. The card shows the last numbers it found (they stay until new ones are found) and how long ago, so it no longer vanishes after a few seconds.
- **Just type the number.** Open the in-game helper and type the number on its own, like **3385** or **3,385**, and it answers **1 × Riccite rock**. The same works in the app's AI and the Discord bot.
- **Screen reading is best effort.** Tested in game: Star Citizen's ping tag (like **📍 3,385**) has digits only about 5 × 9 pixels, blurred by the HUD's colour fringing, so Windows' text reader often misses them. When it gets close, a misread like "c.770" is now read as 6,770, and a reading is kept only when it's a real rock or gem signature, so the rest of the HUD never shows up as a scan. When the card stays empty, type the number.
- **/showlocation on a planet puts you on the map.** A /showlocation shows where you are at the top of Locations (**📍 You: Nyx I · lat, long · Afternoon**, or in space and how far from what), and on a planet or moon it opens its map with a green **You** pin where you are. The pin moves as you fly; click the 📍 chip to go back to it. Fixed: on Nyx I (and anywhere the game names the system differently), your spot could read as "In space".
- **Bookmarks for places with no quantum marker.** After a /showlocation, click **★ Bookmark** next to the 📍 You chip, or press **Ctrl+Shift+B** in game, and your spot is saved to Locations › Saved spots. Press **Ctrl+Shift+G** in game for directions to your bookmarks over the game (newest first, on the planet you're on; press again for the next one), or ask the helper: "bookmark this as Cave", "take me to Cave", "take me to my last bookmark", "my bookmarks". The keys can be changed in Locations › Game link › Hotkeys.
- Dead Orbit 1.13 and later on Windows update themselves to 1.40. No crew server SQL this time.

## What's new in 1.39

- **The game link works on more PCs.**
  - **Star Citizen installed anywhere:** Dead Orbit reads the RSI Launcher's own log to see which folder it installed and launches the game from, so a game on any drive or in any folder is found by itself. The Game Log tab's folder box still works for anything unusual.
  - **Linux:** the game is found in every usual setup: the LUG helper / Lutris (~/Games), Lutris prefixes, Bottles (including Flatpak), Steam (Proton), Heroic and a WINEPREFIX of your own, including a custom game folder inside one. Telemetry, /showlocation, directions, distances and the second screen's readings work there.
    - The overlay over the game, its hotkeys and the second screen's buttons work on Linux too, on X11 desktops, and on Wayland desktops with **Overlay on Wayland** turned on in Locations › Game link (Dead Orbit then runs on XWayland, like the game). They need the X11 tools `xprop` and `xwininfo` (Debian/Ubuntu/Mint: `sudo apt install x11-utils`; Fedora: `sudo dnf install xprop xwininfo`; Arch: `sudo pacman -S xorg-xprop xorg-xwininfo`), plus `xdotool` for the second screen's buttons. Play in Borderless or Windowed mode. Steam Deck Game Mode (gamescope) is best effort. Locations › Game link says what's missing if it can't follow the game. Starting Dead Orbit with `DEADORBIT_WAYLAND=1` keeps it on native Wayland, without the overlay.
  - **Scaled displays:** the overlay and the scan reader now line up with the game when Windows display scaling is 125 %, 150 % or more, and in Windowed mode they cover the game's picture, not its title bar.
- **The scan reader sees blue numbers on pale rocks.** It looks at how blue the text is as well as how bright, so a signature over a light-coloured rock or a bright patch is read too.
- **The Discord bot knows scan numbers:** ask `/ask I scanned 7770` and it says 2 Agricium rocks.
- Dead Orbit 1.13 and later on Windows update themselves to 1.39. No crew server SQL this time.

## What's new in 1.38

- **What did I scan?** Ping, and the number next to an unknown contact is one kind of rock or gem's radar signature times how many there are. Dead Orbit tells you what it is: **7,770 = 2 Agricium rocks**, **3,170 = 1 Quantainium rock**, **12,000 = 3 Beradom, Feynmaline or Glacosite gems, or 4 of the 3,000 gems**.
  - **Over the game, by itself (desktop, Windows):** while the game's telemetry says you're in **Scanning** or **Mining** mode, Dead Orbit reads the signature numbers off the game screen every 2 seconds and a **Scan** card on the overlay says what each one is. **Ctrl+Shift+9** reads the screen once at any time, and **Ctrl+Shift+8** shows or hides the Scan card.
    - It takes a picture of the game window, like a screenshot, and reads it with Windows' own text reader (OCR). It never reads or touches the game itself. It only reads while you're scanning or mining with the game in front, and the overlay leaves itself out of the picture.
  - **Mining › What did I scan?**: type the number, see the last numbers read from the game, and every rock and gem's signature in one table.
  - **Ask the AI** in the app or the in-game helper: "I scanned 7770", "what is a 3170 signature".
  - Signatures come from SC Miner (the Mining tab's data) and cover mining rocks and gems, not ships or salvage. Gems share 3,000 and 4,000, so it lists every gem it could be.
- Dead Orbit 1.13 and later on Windows update themselves to 1.38. No crew server SQL this time.

## What's new in 1.37

- **A diamond in the direction to fly.** When the AI or Locations has given you a destination on a planet or moon and you've typed /showlocation, an orange diamond sits over the game where the place is, with its name, the distance and the ETA. When the place is behind you or off to the side, a blinking arrow at the edge of the screen shows which way to turn. **Ctrl+Shift+7** shows or hides it.
  - The game sends your ship's heading but not its pitch, roll or camera, so the diamond is placed left or right by the turn (spread by the field of view in your game settings) and up or down as the place looks from a ship flying level. It's most exact when you fly level and look straight ahead.
- **Directions on foot.** The game sends no heading on foot, so the diamond and heading tape are for flying. On foot the Directions card gives the distance and the compass bearing to face on your visor's compass; type /showlocation again to update it.
- **A hotkey for each overlay card.** While Star Citizen is in front:
  - **Ctrl+Shift+1** your spot, **2** directions, **3** heading tape, **4** quantum, **5** ground warnings, **6** low oxygen, health and fuel, **7** the diamond: each shows or hides that card.
  - **Ctrl+Shift+0 shows them all again**, and turns the overlay back on if it was off or hidden. **Ctrl+Shift+N** still hides the whole overlay.
  - A short note on the overlay says what the key did ("Heading tape hidden").
  - Change any of them in **Locations › Game link › Hotkeys for each card** (Ctrl+Shift or Alt+Shift with a number, or none). Each card's button shows its key, and there's a **Show all** button too.
- **The overlay says how to get directions.** With the game connected and no destination picked, the Directions card tells you to open the helper, say "take me to …" and type /showlocation.
- The AI answers "what are the hotkeys for the overlay cards".
- Dead Orbit 1.13 and later on Windows update themselves to 1.37. No crew server SQL this time.

## What's new in 1.36

- **Every place on the game's star map is now in Locations**, taken from Star Citizen's own game files (5.0.205). The places come with the app: you don't need the game installed to see them.
  - **Nyx is mapped.** Nyx I's 631 settlements, outposts, farms, research sites, mining sites and outlaw caches are on its planet map. Levski, Delamar, the four People's Service Stations, both gateways, the Glaciem Ring transit points and the QV Breaker Stations all have their spots now. Nyx goes from 15 places without a spot to 649.
  - **Stanton:** 44 more outposts (microTech security centers, ArcCorp security posts on Lyria and Wala, HDRSO-Newman and HDRSO-Sims), 12 asteroid mining bases and the RSI Event Platforms.
  - **Pyro:** the 87 RMB asteroid bases, PYAM-EXHANG-0-1, and spots for the RAB bases and gateways that had none.
- **/showlocation works in Nyx.** At Levski it says where you are (tested with a real /showlocation from Levski: 4.3 km from the game-file spot). The Locations page switches to the system you're in.
- The AI can route you to all of these: "take me to Levski", "how far is Nam's Hub from Levski".
- Dead Orbit 1.13 and later on Windows update themselves to 1.36. No crew server SQL this time.

## What's new in 1.35

- **The AI navigates for you.** Ask it in the app (Ctrl+J or Ctrl+K) or in the in-game helper (Ctrl+Shift+Space):
  - **"Take me to Jumptown"**, "navigate to Area18", "set a course for New Babbage" or "I want to go to Orison": it gives the route and turns on **directions over the game**, so the overlay shows the distance, which way to turn and the ETA while you fly.
  - The route covers the jump point if the place is in another system, the quantum marker to use, and for a place with no marker of its own, the nearest marker and then the distance and heading to fly.
  - Type **/showlocation** in the game's chat first: from where you are it adds the quantum distance, or on the same planet the distance and heading.
  - **"How do I get to …"** gives the route without turning anything on, and **"clear directions"** turns them off.
  - Directions over the game work for places on a planet or moon; for a space station it gives the route and you follow the game's own quantum marker.
- Dead Orbit 1.13 and later on Windows update themselves to 1.35. No crew server SQL this time.

## What's new in 1.34

- **Game link** (Locations tab › **Game link**): Dead Orbit now connects to Star Citizen while you play.
  - **/showlocation:** type it in the game's chat and Dead Orbit picks up the coordinates by itself: your planet or moon, latitude and longitude, local time and the nearest places. A coordinates line a friend sends you can be pasted in too.
  - **Live readings** from the game's own **Game Telemetry**: ship, speed, heading, height above ground, fuel, shields, quantum travel, vitals and your tracked contract. Turn it on in the game: Options › **Comms, FOIP, VR & Head Tracking** (last tab), at the bottom: **Game Telemetry** on, and type a passphrase. Dead Orbit reads it from the game's settings by itself.
- **Overlay over the game:** press **Directions over the game** on any place (or ➤ on a saved spot) and small cards over Star Citizen show your spot, the distance and which way to head with a turn arrow and ETA, a heading tape, quantum travel and PULL UP / SINK RATE / TOO LOW warnings. Clicks go straight through it, it only shows while the game is in front (play in Borderless or Windowed), and **Ctrl+Shift+N** hides it. A diamond over the game marks the direction to fly. Each card has its own show / hide key (**Ctrl+Shift+1** to **7**, **Ctrl+Shift+P** for pinned rows), **Ctrl+Shift+B** bookmarks your spot, **Ctrl+Shift+G** gives directions to your bookmarks, and **Ctrl+Shift+0** shows them all. Pick its corner, size and cards in Game link.
- **Second screen (phone, tablet or another PC):** cockpit screens with the game's readings in a browser on your home Wi-Fi: Flight, Power, Ship, Combat, Vitals, Route and Contract, in four themes (Cockpit, Amber, Bridge, Night). Turn it on in Game link and open the link it shows. The first time, Windows asks whether Dead Orbit may use the network: allow it on private networks.
- **Buttons on the second screen** (1.59 put them on the Deck page, see above): turn on **Buttons** and the second screen gets:
  - a **Power** page: weapons, engines and shields pips (+ and − move one, Max and Min send them all), each one's on/off, the power plant throttle and Reset pips;
  - a **Controls** page: landing gear, autoland, flight ready, lights, VTOL, decoupled, cruise, decoys, noise, targeting, scanning and more.
  They press the key from your own game bindings (or the game's default), only while Star Citizen is the window in front. **Button keys** in Game link lets you change one. Self-destruct, eject and jettison are left out.
- **Real planet maps:** the globe and map show the real surfaces of 29 planets and moons (from VerseGuide's planet textures, made with PlanetFab).
- **Pyro fixed:** the game turned Pyro's map 85°; places and /showlocation in Pyro now use the new positions (local times didn't change).
- The AI answers questions about all of the above.
- Dead Orbit 1.13 and later on Windows update themselves to 1.34. No crew server SQL this time.

## What's new in 1.33

- **Star Citizen 5.0 live data on every tab.** Ships, DPS, Parts, Ship Shops, Mining, Crafting and Find It now use the live 5.0 game data. 1.31 had the 5.0 test-server data.
- **Blueprints tab on 5.0:** missions, craft times and materials now come from the 5.0 data. One of its two sources is still on 4.10.3. Missing material amounts (like Glacosite) are filled in, 4 blueprints that 5.0 dropped are gone, and reputation needs are 5.0's. Example: Veteran Contractor now takes 4,800 reputation (it was 15,000), and the first rank is Applicant.
- **Ship pictures:** the HM6 Auxilia and the MISC Raptor have pictures now. The Pelican doesn't yet (the Star Citizen Wiki has none).
- **Mission ship picker:** ships you couldn't pick for a mission are there now: Pelican, Raptor, HM6 Auxilia, Greycat MFC, C8 Pisces, F8A Lightning, F7A Hornet Mk I, Dragonfly Star Kitten and the Command Module.
- **The AI:** "what does Wikelo want for the Polaris" answers with the ship again, not 5.0's new Polaris Bit trade.
- **Taskbar icon:** on Windows, an old Start menu shortcut from an earlier version could leave a broken icon on the taskbar. The app now fixes that shortcut by itself.

## What's new in 1.32

- **Forgot your password?** Ask a General or Administrator: on the **Crew Roster** they open your card's **Rank & permissions** and press **Reset password**. That gives them a one-time code (like K7QM-4XPA) to send you, with a **Copy message** button for Discord. On the sign-in screen press **Forgot your password?** and enter your email, the code and a new password, and you're signed in with your profile and rank as they were. On a device that never joined, paste an invite code there too.
- A code works once, for 24 hours, and only with that person's own email. 5 wrong tries cancel it, and a new code cancels the old one. The new password signs you out on your other devices. Only an Administrator can reset a General's or an Administrator's password.
- **Change password:** signed in, change yours in **Settings → Internet Crew Link → Change password**.
- The AI answers "I forgot my password" and similar questions.
- **Crew server:** a General or Administrator runs the setup SQL once more (**Settings → Internet Crew Link → Copy setup SQL**, paste it in the Supabase SQL Editor, click Run). Until then **Reset password** says so. Nothing on the crew is lost.

## What's new in 1.31

- **Star Citizen 5.0 data.** 5.0 went live on December 18. Most fan sites still showed 4.10.3 as their live data, so Dead Orbit uses their 5.0 test-server data (the build that went live) until they switch over, then goes back to their live data by itself. **Update data** on each tab does the same.
- **Ships and DPS:** 230 ships, with the 5 new ones: Anvil HM6 Auxilia, Greycat MFC, MISC Pelican, MISC Raptor and Origin M60. The MPUV Tractor is now the modular MPUV. 5.0's ship weapon changes are in: guns hit much harder and shields are stronger, so DPS and shield numbers are higher everywhere.
- **Parts:** 2,543 parts, with the new HM6 parts and liveries.
- **Crafting:** SC Crafter's live 5.0 data, 1,724 blueprints. The new career-board missions have readable names.
- **Mining:** SC Miner's 5.0 data. **Find It, Trade, Locations and Wikelo:** fresh data, 5 new places in Locations.
- **Still coming:** the Blueprints tab (contractors and ranks) stays on 4.10.3 until its sources move to 5.0. The new planet Nyx I isn't in Locations yet: no source has its places or map position. The HM6 Auxilia, Pelican and Raptor show the ship icon until the Star Citizen Wiki has pictures, and no shop sells the new ships for aUEC yet.
- Nothing to change on the crew server.

## What's new in 1.30

- **Mission Control error fixed.** Leaving Mission Control less than a second after opening it no longer causes an error in the background. It has been there since the first version and did no harm, but it's gone now.
- Nothing to change on the crew server.

## What's new in 1.29

- **Crafting → Resources.** A Blueprints / Resources switch at the top of the Crafting tab. Resources lists all 37 crafting materials with how many blueprints use each, like SC Crafter's Resources tab, with search, **Rewards only** and A–Z / Most used. Pick one to see its sell price, where to mine it, which stats its quality changes and every blueprint that uses it with how much it needs, by type. Click a blueprint to open it.
- On a blueprint, a material that isn't mined from rocks opens its resource. The app search and the AI ("what can I craft with tungsten") open the resource too.
- Nothing to change on the crew server.

## What's new in 1.28

- **Mining → Update data works again.** SC Miner (scminer.rocks) changed its website, so the update stopped with "could not find: refineries, gear". It reads the new site now. Laser, module and gadget prices and shops come from SC Miner's current shop list (cheapest first).
- The Mining data in the app is refreshed too.
- Nothing to change on the crew server.

## What's new in 1.27

- **Donor Gold theme.** A second theme for people who donated: polished gold titles, buttons and panel edges. The same Donor switch on the Crew Roster unlocks both donor themes (it is now called **Donor themes**), so people who already have Rainbow RGB get Donor Gold too.
- **Rainbow RGB cycles three times faster**: once round the rainbow every 15 seconds.
- **Rainbow RGB keeps moving** whenever you can see Dead Orbit. In 1.26 it stood still unless Dead Orbit was the window you were using. It still stands still with Animations off, and stops while Dead Orbit is minimized or covered, for example by a full-screen game.

## What's new in 1.26

- **Rainbow RGB theme, for people who donated.** The colours move slowly round the whole rainbow, whenever you can see Dead Orbit. They stand still with Animations off, and stop while Dead Orbit is minimized or covered, for example by a full-screen game, so the theme doesn't slow your game down.
- **An Administrator turns it on for each person:** **Crew Roster → Rank & permissions → Rainbow RGB theme**. The person gets a message and can pick the theme in Settings. Untick it to take it back; they return to the Dark theme.
- Everyone else sees the theme in Settings with a lock and how to get it. Dead Orbit can't see who donated, so tell an Administrator after you donate.
- Nothing to change on the crew server.

## What's new in 1.25

- **New Discord link.** The Discord button in the top bar, **Join the Discord** in Settings and the AI's answer now use an invite that never expires: https://discord.gg/G2WUBvhUda. The link in older versions stops working on January 14, 2027.
- Nothing to change on the crew server.

## What's new in 1.24

- **Remove takes someone off the crew for real.** **Crew Roster → Remove** now also ends the person's login: they can't read or change anything on the crew any more, and their app goes back to the sign-in screen. Before, only their name left the roster.
- **The invite code changes** when you remove someone with a login, so the code they have stops working. Everyone else's app fetches the new one by itself. Make a new invite code for anyone you invited who hasn't joined yet.
- They can come back with a new invite code, as a Recruit. To keep someone out for good, use **Block**.
- **Crew server: one step to turn this on.** A General or Administrator copies the setup SQL again (**Settings → Internet Crew Link → Copy setup SQL**) and runs it in the Supabase SQL Editor. It then works for removals from older versions of the app too.

## What's new in 1.23

- **Sign-in required.** Dead Orbit opens only for people signed in to a crew with an email and a password, on the computer and on the phone. If you are signed in already, nothing changes.
- **Joined with just an invite code?** Dead Orbit asks you once to pick an email and a password. Your profile and rank stay as they are.
- **New members** enter the invite code, an email, a password and their name on the first screen.
- **Works offline for a week.** Without a connection, Dead Orbit keeps opening for 7 days after it last reached your crew.
- **Shut out old versions.** In **Settings → Internet Crew Link → Oldest version allowed**, a General or Administrator picks the oldest version the crew accepts. Older apps can't read or change anything on the crew. From 1.23 on they show an "Update to continue" screen; 1.22 and older show the reason as a sync error. The setting lists who hasn't updated yet.
- **Crew server: one step to turn that on.** A General or Administrator copies the setup SQL again (**Settings → Internet Crew Link → Copy setup SQL**) and runs it in the Supabase SQL Editor. Running it again is safe, and no version is shut out until someone picks one.
- **Support Dead Orbit.** Settings has a **Donate with PayPal** button that opens the [donation page](https://www.paypal.com/pool/9vioxWbB61) in your browser. Dead Orbit stays free.
- Fixed: the **Join crew** button on the locked screen showed only part of its icon.

## What's new in 1.22

- **Block people who misuse the app.** On the **Crew Roster**, a General or Administrator opens **Rank & permissions** on someone's card and presses **Block**. Their computer and phone apps lock within about 15 seconds and show the reason, and the crew server refuses their login, its email and the devices they used, even from a modified app.
- **Unblock** them in the new **Blocked** tab on the Crew Roster: they come back with the same profile and rank.
- Blocking can change the invite code at the same time, so old codes stop working. Everyone already on the crew stays on it.
- **Crew server: one step to turn blocking on.** A General or Administrator copies the setup SQL again (**Settings → Internet Crew Link → Copy setup SQL**) and runs it in the Supabase SQL Editor. Running it again is safe. Everything else works without it.
- **Trade:** a shop that was out of stock when last reported is never the best run, and impossible stock and demand reports are ignored.
- **AI:** "quantanium" is understood as the ore in mining questions, and it can tell you how to block and unblock someone.
- Dead Orbit 1.13 and later on Windows update themselves to 1.22.

## What's new in 1.21

- **A picture of every ship.** All 225 ships and ground vehicles now have one on the **Ships** (Ship Shops) and **DPS** tabs: a big one beside the ship's name, and a small one on every row of the list.
- The pictures are built in, so they work without a connection. The phone app downloads them once (about 10 MB), the first time you open either tab, and not again with each update.
- They come from the Star Citizen Wiki. Who owns or made each one is written under it, with a link to its page.
- Settings now says that Dead Orbit is an unofficial Star Citizen fan app.
- The Windows and Linux apps are about 11 MB bigger.
- Dead Orbit 1.13 and later on Windows update themselves to 1.21. No server change is needed (no SQL to rerun).

## What's new in 1.20

- **The AI reads typos by what you're asking about.** "profit on 32 scu of aron" is argon, "rent a morh" is the MOTH, "best s3 copler" is a cooler and "weapons on the reliant tans" is the Reliant Tana. Typos in crew names work too ("what rank is talo").
- **"Where to mine aluminum" works.** The game spells the ore Aluminium, so the AI used to give trade prices instead of mining spots. Aluminum prices now mention the ore's price too.
- **Item names it used to misread**: "how much is the Argus Helmet Gold/Gray/Black" gives the price (it was taken as a crafting question about gold), and "Hello Sunshine Happy Planter" is no longer just greeted back.
- **Fewer wrong guesses**: cut-off words like "membr" and "comm" are gone from its English word list.
- **The 1.2 million question exam again**: 99.996% right, up from 99.92% on the same questions. That is 42 misses, and most of those are fixed since.
- The Discord bot's `/ask` gets the same improvements.
- Dead Orbit 1.13 and later on Windows update themselves to 1.20. No server change is needed (no SQL to rerun).

## What's new in 1.19

- **Join the Dead Orbit Discord.** A new button in the top bar opens the server invite (https://discord.gg/G2WUBvhUda). It is in Settings too, on the desktop and the phone, and the AI gives the link when you ask for it.
- **The AI is much better at typos.** "how do i plam an op", "mustang delya price" and "who singed up for jumptown" now get the right answer. It prefers words people ask with, looks at the words around a typo, and no longer turns a typo into a crew member's name when that makes no sense.
- **"is thier a way to..." and "by a cutlass"** are read as "is there a way to..." and "buy a cutlass".
- **"How do I start a Wikelo trade"** explains how his trades work. Before, it showed a ship's price.
- **Checked on 1.2 million questions**, now with common misspellings like "waht" and "hwo" among them: 99.92% right (the last version got 99.54% on an easier set).
- The Discord bot's `/ask` gets the same improvements.
- Dead Orbit 1.13 and later on Windows update themselves to 1.19. No server change is needed (no SQL to rerun).

## What's new in 1.18

- **The AI understands spelling mistakes.** "how much is a cutlas blak", "wher can i by a cutlas" and "waht missions are coming up" now get the right answer. It checks words it doesn't know against the app's own words, every ship, item and place name, 10,000 common English words and your crew's names. If its first guess finds nothing, it tries the next one.
- **Shorter, vaguer questions work.** "settings", "any ops", "missions?", "cutlass price", "the pit?" and a place name on its own now get a full answer.
- **Fixes found by a 1.2-million-question test** (50,000 different questions for each of the 24 tabs, none repeated; the AI now scores 99.54%):
  - "where is Supply Gap" and "Rod's Fuel 'n Supplies" show the place instead of the Supplies help.
  - "how far is Lost and Found from Lorville" works (the "and" in the name broke it).
  - "890 jump how much" gives the ship's price, not 890 of something.
  - "MPUV Cargo" gives its price; "f7c price" gives the version a shop sells.
  - "unlock X" means the blueprint, "compboard value" gives the trade price, and part names with "mining" in them no longer open the Mining tab.
- The Discord bot's `/ask` gets the same improvements.
- Dead Orbit 1.13 and later on Windows update themselves to 1.18. No server change is needed (no SQL to rerun).

## What's new in 1.17

- **AI price answers fixed.** "How much does a Cutlass Black cost in game" now gives the price. Before, "in game" made the AI explain the in-game helper window instead. Prices asked "in Star Citizen" or "in the verse" work too.
- **"blk" means Black.** "Cutlass blk" now finds the Cutlass Black (it found the Cutlass Red before).
- The same fixes are live in the Discord bot's `/ask`.
- Dead Orbit 1.13 and later on Windows update themselves to 1.17. No server change is needed (no SQL to rerun).

## What's new in 1.16

- **Sharper planets.** Every planet and moon in the Locations planet view is now drawn at 2048 × 1024, with lit mountains and valleys. Each world gets its own look from its description: craters on Daymar, Yela and the other airless moons, canyons on Ignis, snow and ice caps on microTech, seas on Fairo, cloud bands and storms on Crusader and Pyro V, city blocks on ArcCorp. A quick version shows at once and the sharp one appears a few seconds later without slowing the app.
- **Starrise and starset checked against VerseGuide.** 11 places on 9 planets and moons in Stanton and Pyro were compared with VerseGuide and now agree to the minute. Pyro's times are counted from the middle of its star, as VerseGuide does (they were 1.5 to 2 minutes later before).
- **Bug Reports: "Which screen?" is a dropdown** with every screen. Before, it only ever offered the screen you had just left.
- The Map view no longer goes blank after zooming in some cases.
- Dead Orbit 1.13 and later on Windows update themselves to 1.16. No server change is needed (no SQL to rerun).

## What's new in 1.15

- **Locations tab (new).** Every planet, moon and place in Stanton, Pyro and Nyx (630+ places) with its **local time right now** and whether it's day or night (night, dawn, starrise, morning, noon, afternoon, evening, starset, dusk), the next starrise and starset in your own time, services (refuel, repair, shops, trade, clinic, habitation, food, refinery, armistice, landing pad, quantum marker), coordinates and the nearest places. Filter by kind, **Daytime now** or **Night now**, and search.
- **Planet view** for each planet and moon: a flat **Map** or a **Globe** you drag to turn and scroll to zoom, with labelled place pins and the star overhead. **Shadow** shows the night side (off, soft or dark), layer buttons turn cities, stations, outposts, bunkers, other places and your spots on and off, and it goes full screen. **Day / night at** shows day and night for any date and time.
- **Click anywhere on a planet** for that spot's local time, next starrise and starset, daylight, coordinates and nearest places, then **Save spot** or **Use as coordinates**. **✎** on a saved spot changes its name.
- **Coordinates**: type a latitude and longitude (or x, y, z) for the local time there. **Saved spots** (★) keeps places and your own spots. **Distance** between two places, with the quantum travel time for the drive you pick and where to refuel. On Windows the 📍 button jumps to where the Game Log last saw you.
- Search (Ctrl+K) finds places, planets and moons, and the AI answers questions like "what time is it in Lorville", "is it night at Orison" or "how far is Area18 from New Babbage". **Update data** on the tab gets fresh place data after a patch.
- Place and planet data: the Murphy Exploration Group (as published by VerseTime); services: UEX; lore: the Star Citizen Wiki. Nyx has no positions yet.
- Dead Orbit 1.13 and 1.14 on Windows update themselves to 1.15. No server change is needed (no SQL to rerun).

## What's new in 1.14

- **Bug Reports tab.** Anyone in the crew can tell whoever runs Dead Orbit what's broken. Give it a short title, how bad it is (**Minor**, **Annoying**, **Broken**, **Crash / freeze**), which screen (it fills in the one you just left), what happened, the steps to make it happen again and what should have happened. Dead Orbit adds its version, the platform and its own recent errors (untick the box to leave the errors out).
- **Generals and Administrators** get a pop-up and a badge on the tab for each new report. They press **Set status** (**Confirmed**, **Being worked on**, **Fixed** with the version it's fixed in, **Won't fix**, **Duplicate**) and can add a note; the person who reported it gets a pop-up.
- **The person who reported it** can **Add info**, **Edit** it while it's open, press **It's fine now** to close it, or reopen it. **Copy** gives the report as text for Discord or a GitHub issue. Filters: **Open**, **Done**, **Mine**, **All**, plus search.
- Reports sync with the crew like chat does, so **no server change is needed** (no SQL to rerun).
- Search (Ctrl+K) and the AI know the new tab ("how do I report a bug").
- Dead Orbit 1.13 on Windows updates itself to 1.14.

## What's new in 1.13

- **Dead Orbit updates itself** (Windows). A minute after it starts, then every 6 hours, it checks for a new version, downloads it in the background and offers **Restart now**; if you wait, it installs the next time you close Dead Orbit. **Settings → Data Vault** has **Check for updates** and an **Update automatically** switch. This is the last version you need to download by hand.
- **Save a login within 24 hours.** On an internet crew, someone who joined with only an invite code is removed from the crew 24 hours after joining unless they save a login (**Settings → Internet Crew Link → Save your login**). The same goes for profiles that have no login linked, counted from when they were made. Dead Orbit reminds you after 5 minutes and Settings shows how long you have left. Email logins and **Reset login** profiles are kept. People already in your crew get a full 24 hours from the moment the new server rules go in.
- **Crew server:** for the 24-hour rule, a General or Administrator copies the setup SQL again (**Settings → Internet Crew Link → Copy setup SQL**) and runs it in the Supabase SQL Editor. Running it again is safe; the result shows one row, **linked**.
- **Sync button on the Crew Roster**: fetches everyone's latest names, ranks and profiles right away (Internet Crew Link and LAN Sync).
- **DPS calculator checked against erkul on every ship.** New **Ordnance** section (missile, torpedo and bomb racks, including racks inside modules) and **Modules** section. The Retaliator's ordnance bays take the torpedo rack or the 64×S3, 48×S3 and 8×S5 bomb racks. Any gimbal can come off (erkul's **Fixed SN Mount**). Every ship's pickers (weapons, mounts, turrets, racks, missiles, bombs, modules, shields, power, coolers, radars, quantum drives, blades, paints, tools) were compared card by card with erkul.games 4.10.3-LIVE and fixed where they differed, for example the Idris-M front turret and Heartseeker Mk II ball turret can be swapped, rocket pod slots and ship-tagged racks are locked like erkul, and a turret holding a tractor beam lists tractor beams, not guns.
- The Missiles card counts missiles, torpedoes and bombs separately.
- The AI answers questions about the login rule, updating and roster sync.

## What's new in 1.12

- **Captains and up can make missions.** The missions permission now comes with the Captain rank (a General or Administrator can still give it to anyone, or take it away).
- **Only the person who made a mission edits or scrubs it.** Other people's missions can only be changed by a General or Administrator, whatever your rank. The Edit button and Mission Setup say whose mission it is.
- **Crew server:** the internet crew link checks the same rules. After updating, a General or Administrator copies the setup SQL again (**Settings → Internet Crew Link → Copy setup SQL**) and runs it in the Supabase SQL Editor; running it again is safe. Until then the server keeps the old rules (Captains can't save new missions). The result shows one row, **linked**: that means it worked.
- The AI answers "who can make missions" and "what rank do I need to make a mission".
- **Phone app:** if it opens blank or still acts like 1.11, close it fully and open it again to load 1.12.

## What's new in 1.11

- **Executive Hangar: every reward ship with its drop chance.** All 8 ships (Meteor, Guardian MX Wikelo War Special, Scorpius Wikelo War Special, F7A Hornet Mk II, F8C Lightning, Cutlass Black, Corsair, Syulen) and the terminal's 13 Military and Stealth builds with their real chances, which add up to 100%. The Scorpius and Guardian MX are no longer marked "probably not meant to be".
- **How to get in**: the steps, where each of the seven compboards is and which keycard it needs, where to print red, blue and Ruin Station keycards, where the three contested zones are, and tips.
- **The AI knows it too**: "what are the odds of the guardian", "where is compboard 5", "where do I get a red keycard", "how do I get into the exec hangar".
- Sources: Star Citizen Wiki, contestedzonetimers.com, Citizen Starter Guide and The Orbital Ledger; timing still from REDLINE.

## What's new in 1.10

- **The AI understands many more ways of asking**, checked with a new exam of 10,000 different questions for every tab (100% on all 22 tabs, three times over). "hey", "pls", ALL CAPS, "can you tell me…", "i wanna know…", "what's the best way to…", "steps to…", "how would someone…", "whos / whats / wheres" all get the right answer.
- **Kinds of items**: "gloves", "i need a hat" or "shotgun" lists how many kinds the shops sell and the cheapest ones, then opens Find It on them.
- Whole names win over the words inside them ("Artimex Core Red Alert", "G-2 Helmet Covalex Edition", "Magnus IV Water Bottle").

## What's new in 1.09

- **The AI knows every tab.** It explains Find It (shopping list, loot and drop spots, what else a shop sells), the Game Log (searching it, earlier sessions), Challenges (issuing one, on-foot fights, recording who won, the win / loss board), and itself: the AI chat (Ctrl+J), asking out loud (Ctrl+M) and setting up the Discord bot.
- **What mined ores are worth**: "how much is beradom worth" says what terminals pay for it.
- Leftover game-file names no longer show up in Find It or search.

## What's new in 1.08

- **No more lag next to the game.** The built-in AI used every CPU core and fought Star Citizen for them, which could freeze the app and slow the PC. It now uses one core, and a question takes a few hundredths of a second.
- **The AI finds items for you from Find It**: "where to buy p8 ammo" lists every P8 magazine with its price and shops. It understands "ammo" and "mags", squashed names like "s38", common typos, and "what shop sells…". The shop item comes before its crafting blueprint unless you ask about crafting.

## What's new in 1.07

- **Find It tab.** Where to buy any item: armor, clothing, guns and attachments, med pens, food, gadgets, decorations and ship parts (7,600+ items from UEX). Every shop that sells or buys it with the price (your system first), **Sold here** for everything else that shop has, and a **Shopping list** that plans the fewest stops or the cheapest buys. **Loot & drop spots** opens the Citizen Starter Guide item finder for the item.
- **Search and the AI know every item**: "where can I buy a P4-AR", "how much are 5 medpens", "where can I sell a P4-AR rifle".

## What's new in 1.06

- **Easier Discord token paste.** Spaces, quotes or a "Bot " in front are ignored, and if what you pasted isn't the token (the Application ID, the Public Key, a 2FA code or a cut-off token), Settings says which it is.

## What's new in 1.05

- **Dead Orbit AI in Discord.** Make a Discord bot, paste its token into **Settings → Discord Bot** and turn it on: people in your server can ask with **/ask**, by mentioning the bot, or in a DM, and get the same answers as the app. It runs inside Dead Orbit while it is open on your PC, with nothing else to install.
- **Game questions only.** The bot answers about ships, trade, mining, crafting, parts and Wikelo. Your crew's missions, members, requests and fleets are never shared, even if someone asks.

## What's new in 1.04

- **Ask the AI out loud.** The Dead Orbit AI has a mic button (or Ctrl+M): ask your question, it stops listening when you stop talking, and the answer is read back to you. It works in the main window, the in-game helper and the phone app.
- **Nothing you say leaves your device.** Speech is turned into text by a small speech model built into the app (Whisper tiny English), and answers are read with your computer's or phone's own voice. Star Citizen names it mishears, like "Lara Knight" for laranite, are matched to the app's own names by how they sound.
- **Smaller download.** The Windows exe no longer carries the AI engine's unused graphics-card builds.

## What's new in 1.03

- **Ranks are enforced by the crew server.** On the internet crew link, Supabase now checks every change against the sender's rank, with the same rules the app shows. A modified copy of the app can only change what its own rank allows. Anything else is dropped, and private chats are only sent to the people in them (plus Generals and Administrators).
- **Each login is one crew profile.** The server remembers which profile each login is, so nobody can act as someone else. New members join as Recruits whatever their app says. Generals and Administrators see **Login linked** on each card in the Crew Roster and can **Reset login** if someone's profile got taken.
- **Bigger chat on phones.** On the phone app, Comms gives the messages most of the screen, with larger text.
- **The taskbar says Dead Orbit.**

**Turning it on for an existing crew** (one time):

1. Everyone updates to 1.03 first. Once the server checks ranks, older versions can still read but their changes are dropped.
2. A General or Administrator opens **Settings → Internet Crew Link**, clicks **Copy setup SQL**, and runs it in the Supabase **SQL Editor**. Its last line links your own login to your profile.
3. For the next 14 days, each member's app links their login to the profile they already use the next time it syncs. After that, a new login joins as a new Recruit. If someone else took a profile, use **Reset login** on that person's card.

While the server checks ranks, LAN sync pauses on that computer, because rows from the local network aren't checked. Everyone syncs through the crew server instead.

## What's new in 1.02

- **Game Log** (Windows and Linux app): reads Star Citizen's log live while you play, the same lines as the in-game `~` console. See what happened this session, search every line, and open earlier sessions. It only reads the text file the game writes.
- **Challenges:** call out a crew member (or anyone) to a ship battle or an on-foot PvP fight, with the ship you're bringing, where and when. Record who won; a win/loss board keeps score.
- **Bug Reports:** anyone in the crew reports what's broken (with the app version and recent errors added); Generals and Administrators set the status and the reporter is told.
- **Requests:** a claim stays on the request with the claimer's name, and the person who asked is pinged. Only the claimer (or a General or Administrator) can drop a claim, and only the person who asked (or a General or Administrator) can mark it complete.
- **Comms:** direct messages between crew members, and a private chat for each claimed request.
- **Announcements:** Generals and Administrators can send an announcement that pops up in the middle of everyone's app until they acknowledge it.
- **Your name and callsign** can be changed once every 24 hours in Settings.
- **Update data** on each data tab pulls the newest data from its source.
- Fixes: the in-game helper showing a black screen on some PCs, LAN reconnecting after a restart.

---

## Getting started

### Windows

1. Download `DeadOrbit-Windows.exe` from the [Releases page](https://github.com/Gmoney8129/dead-orbit/releases/latest) and run it. It is a portable app, so there is nothing to install.
2. Windows may show **"Windows protected your PC"**, because the app is not code-signed. Click **More info → Run anyway**.
3. The first time, you are the **Administrator** of a new crew on this computer. Rename yourself in **Crew**.
4. **It updates itself.** A minute after it starts (then every 6 hours) Dead Orbit checks for a new version, downloads it in the background and offers **Restart now**; if you wait, it installs the next time you close Dead Orbit. **Settings → Data Vault** has **Check for updates** and an **Update automatically** switch. (From 1.13 on; earlier versions need one manual download.)

### Linux (x64)

Unpack `DeadOrbit-linux-x64.tar.gz`, open a terminal in the `DeadOrbit` folder and run `./start-dead-orbit.sh`. `README-LINUX.txt` in that folder covers the `chrome-sandbox` fix that newer Ubuntu versions need, and the firewall ports for LAN sync. From 1.50 the Linux copy has the built-in AI too, like the Windows one.

#### What Linux players need

- Two small standard X11 tools, **`xprop`** and **`xwininfo`**, plus **`xdotool`** if you use the second screen's buttons:
  - Ubuntu, Mint or Debian: `sudo apt install x11-utils xdotool`
  - Fedora: `sudo dnf install xprop xwininfo xdotool`
  - Arch: `sudo pacman -S xorg-xprop xorg-xwininfo xdotool`
  - openSUSE: `sudo zypper install xprop xwininfo xdotool`
- **KDE Plasma on Wayland:** also install **`kdotool`** (Arch / CachyOS: `paru -S kdotool`), so the game is found when it runs on Wine's own Wayland driver. The second screen's buttons need it there too.
- **The game in Borderless or Windowed mode.**
- **Game not found?** Open **Settings › Star Citizen Folder** and choose your Wine prefix (the folder with `drive_c` in it) or the game's `LIVE` folder. (1.55 and later.)
- If a tool is missing, **Settings › Game link** says which one. `README-LINUX.txt` in the download has the same instructions.
- **If the overlay still doesn't show:** press **Test: show it for 10 s** in Settings › Game link. If you see the cards, drawing works and Dead Orbit isn't finding the game's window: the line under "On Linux" says which window it saw in front, and **Can't find the game? Show it over the whole main screen while the game runs** is the fallback. If you see nothing (or a black box), turn on your desktop's window effects (compositing).

Also good to know:

- X11 and Wayland desktops both work. On Wayland, Dead Orbit runs natively; for the overlay, turn on **Overlay on Wayland** in Settings › Game link and Dead Orbit restarts on XWayland, like the game. If its window can't start there, it turns that off by itself and starts natively again. Steam Deck Game Mode is best effort.
- The see-through overlay needs your desktop's window effects (compositing) on, or it shows as a black box. GNOME, KDE, Cinnamon and most others have them on already. GNOME may keep a full-screen game above the overlay: if so, use Windowed mode.
- Ubuntu 24.04 and newer: if Dead Orbit closes straight away, run the one-time `chrome-sandbox` fix in `README-LINUX.txt`.
- LAN sync (same network only) needs UDP port 47801 and TCP port 47810 open in your firewall. Internet sync with an invite code needs nothing.
- To force native Wayland, start it with `DEADORBIT_WAYLAND=1 ./start-dead-orbit.sh`; `DEADORBIT_X11=1` forces XWayland.

### iPhone and Android

Open <https://gmoney8129.github.io/dead-orbit/> and add it to your home screen: on iPhone **Safari → Share → Add to Home Screen**, on Android **Chrome → Install app** (or ⋮ → Add to Home screen). It has every screen. Notifications on iPhone only work once it is on the Home Screen. The phone app has no LAN sync, in-game helper or AI model; it joins crews over the internet. Voice questions work on the phone too: the first time you tap the mic it saves the speech model on the phone (about 57 MB, once, kept across updates), then it works offline.

### Joining someone else's crew

Get an invite code (`DORB-…`) from your crew's leader. Dead Orbit starts with a sign-in screen: paste the code, pick an email and a password, type your name and click **Join crew**. You start as a Recruit.

You stay signed in. Without a connection Dead Orbit keeps opening for 7 days after it last reached the crew. If you sign out, you sign back in with your email and password.

On another phone, browser or computer, or after the browser's data is cleared, paste an invite code, enter the same email and password and leave the name empty. You come back as the same person with the same rank instead of a new Recruit.

---

## The screens

The tab bar along the top holds the screens. Drag tabs to reorder them, and use **Settings → Tab Bar** to hide some or pick the start tab. The icon rail on the left holds search, the AI and the crew screens.

### Crew and missions

| Screen | What it does |
| --- | --- |
| **Dashboard** (Mission Control) | Upcoming missions with their countdowns and your RSVP, a star calendar of mission days, and quick actions. |
| **Countdown** | A big countdown to the selected mission, with the **mission fleet**: each crew member picks the ship they are bringing and whether they bring cargo. |
| **Launch Mode** | A full-screen countdown with a warp effect. Press F11 or the rocket icon; Esc leaves. |
| **Mission Setup** | Create or edit a mission: name, time, description and supplies. Ctrl+N opens it. |
| **Supplies** (Cargo Manifest) | Everything the mission needs (container, ammo, tool, food, tech, medical, fuel, other) and who has committed what. |
| **Comms** | Crew chat: one channel for the whole crew plus one per mission, **direct messages** (click a name, or **+** under Direct messages), a private **chat for each claimed request**, and **Announcements**. Private chats are seen only by the people in them; Generals and Administrators can read them to settle disputes, and only Administrators can write in a request chat they are not part of. |
| **Requests** | Ask the crew for ore, an item, a ship (with the aUEC still needed), a service such as an escort, or anything else. Anyone who can help claims it; the request stays on the list with **Claimed by** their name, and the person who asked is pinged. Only the claimer (or a General or Administrator) can drop the claim; only the person who asked (or a General or Administrator) marks it complete. **Chat** opens the private request chat. |
| **Challenges** | Call out someone in the crew, or post an open challenge anyone can take, to a **Ship battle** or an **On foot (FPS)** PvP fight. Say the ship (or loadout) you're bringing, where, when, and any rules or stakes. They get a pop-up and **Accept** with their own ship, or decline. Either fighter records who won and the score; the **Win / loss board** keeps everyone's record. **Message** opens a private chat with your opponent. On the desktop app the form offers the ship and place the Game Log last saw you in. |
| **Bug Reports** | Tell whoever runs Dead Orbit what's broken. Give it a short title, how bad it is (**Minor**, **Annoying**, **Broken**, **Crash / freeze**), which screen (it guesses the one you just left), what happened and the steps to make it happen again. The app version, the platform and the app's recent errors are added for you. Generals and Administrators get a pop-up and a badge, then **Set status** (**Confirmed**, **Being worked on**, **Fixed** in a version, **Won't fix**, **Duplicate**) with a note; the reporter is told. The reporter can **Add info**, **Edit** while it's open, or press **It's fine now**. **Copy** gives the report as text for Discord or a GitHub issue. Reports sync with the crew like everything else; no server change is needed. |
| **Crew** (Crew Roster) | Everyone in the crew, their rank and permissions, who is online, invite codes and joining. **Use console** hands this computer to another crew member. |

### Star Citizen tools

| Screen | What it does |
| --- | --- |
| **Trade** | Cargo routes. Pick your ship (or type the cargo space), a budget and a system, and it ranks every buy → sell run by profit, loading as much as fits your hold, their stock, their demand and your budget. Also: every commodity, where to buy and sell it, and a profit simulation per ship. Prices are fetched live from UEX when the tab opens; a bundled copy is used offline. |
| **Mining** (Mining Survey) | Every ore with its locations and abundance, hazards, refinery bonuses, lasers, modules, gadgets a radar-signature cheat sheet, and **What did I scan?**: type a ping's signature number to see which rock or gem it is and how many; on the desktop, **Shift+click** a cheat sheet row to pin it over the game. |
| **Crafting** | Every crafting blueprint: materials, a quality slider that shows each bonus at that quality, craft time, base stats and which missions give the blueprint. **Resources** (as on SC Crafter) lists every material with how many blueprints use it; pick one to see each blueprint, how much it needs, which stats its quality changes and where to mine it. |
| **Blueprints** | Which missions pay out each blueprint, who gives them, and the rank and reputation needed. A second view picks a contractor and lists what each rank opens up. |
| **Parts** (Component Finder) | Every ship component (weapons, shields, coolers, power plants, quantum drives, missiles, paints…) with key stats and every shop that sells it, with prices. Filter by category, size, grade and system. |
| **Find It** | Where to buy any item: armor, clothing, personal weapons and attachments, gadgets, medical, food, decorations and ship parts (7,600+ items from UEX). Every shop that sells or buys it with the price, nearest system first, **Sold here** for everything else a shop has, and a **Shopping list** that plans the fewest stops (or the cheapest buys) and copies as text. **Loot & drop spots** opens the Citizen Starter Guide item finder for that item. |
| **DPS** (DPS Calculator) | Fit any ship or ground vehicle and see its damage, shields and power, using the same maths as erkul.games, with a picture of each one. Every part erkul lists for each ship: guns, missile, bomb and torpedo racks, point defence turrets, shields, power plants, coolers, quantum and jump drives, radars, EMPs, quantum dampeners, flight blades (which change the ship's speeds), paints, mining lasers and modules, salvage heads and modules, tractor beams, ore and fuel pods, and module bays such as the Retaliator's Ordnance bays (torpedo racks or its 64×S3, 48×S3 and 8×S5 bomb racks); any gimbal can come off (erkul's **Fixed SN Mount**) for a gun the hardpoint's full size; an **Ordnance** section lists every missile, torpedo and bomb rack (including racks inside modules) and a **Modules** section every module bay; manage power pips; set crafted quality per part; compare fits; test against a target ship; a cart lists where to buy the parts you swapped in. Builds can be saved and shared with the crew. The 54 Wikelo and Executive Hangar ships are ships of their own here, each with the parts and the paint it really comes with. |
| **Ships** (Ship Shops) | Where to buy or rent every ship and ground vehicle, cheapest first, with a picture of each one. |
| **Gear** | Handheld guns with their attachments (damage at any distance, shots and time to kill, compare up to three) and an armor builder with protection, room, weight and a 3D figure in the real colors. |
| **My Fleet** | The ships you own, each with a name, insurance, where it is, notes and its loadout. "Fit it in the DPS Calculator" opens its parts there. Totals for hold, seats, DPS and value. |
| **Locations** | Every planet, moon and place in Stanton, Pyro and Nyx (1,400+ places, everything on the game's star map): a map of the system, and a **planet view** for each planet or moon: a flat **Map** or a spinning **Globe** you drag to turn and scroll to zoom (sharp 2048 x 1024 surfaces with lit mountains, craters, canyons, ice caps, seas, cloud bands or city blocks, drawn by the app to match each world's description), with labelled place pins, the star overhead, a **Shadow** layer (off, soft or dark night side), layer toggles (cities, stations, outposts, bunkers, other, your spots), full screen and a **Day / night at** picker that shows day and night for any date and time. **Click anywhere on the planet** for that spot's local time, phase, next starrise and starset, coordinates and nearest places, then save it as a spot or use it as coordinates. Each body also shows its stats (type, habitable or not, orbit, radius, length of day, places, moons) and the lore. Each place shows its type, services (refuel, repair, shops, trade, clinic, habitation, food, refinery, cargo, armistice, landing pad, quantum marker), coordinates, its **local time right now** with the phase (night, dawn, starrise, morning, noon, afternoon, evening, starset, dusk, polar day or night) and the next starrise and starset in your own time, plus its nearest places. **Coordinates**: type a latitude and longitude (or x, y, z) on any planet or moon for its local time and the nearest places. **Saved spots** (★) keeps places and your own coordinates. **Distance** between two places, with the quantum travel time for a drive you pick and where to refuel. On the desktop the 📍 button jumps to where the Game Log last saw you. Starrise and starset times were checked against VerseGuide on 11 places across Stanton and Pyro and agree to the minute. Positions and day lengths: the Murphy Exploration Group data (as used by VerseTime) and, for every place it lacks (all of Nyx), Star Citizen's own game files; services: UEX; lore: the Star Citizen Wiki. |
| **Exec Hangar** | The PYAM Executive Hangar timer: open, resetting or closed, the five lights, countdowns, every opening for the next two days in your local time and alerts before it opens. **Ships in the hangars**: all 9 reward ships (with the M80 new in 5.0), which builds each comes in and their drop chances. **How to get in**: the steps, the three contested zones, where each of the seven compboards is and which keycard it needs, where to print keycards, buttons that open a room map of each place on the Citizen Starter Guide, and tips. Timing comes from Arkanis (exec.arkanis.cc), read live; ships, chances and the guide from the Star Citizen Wiki, contestedzonetimers.com, the Citizen Starter Guide and The Orbital Ledger. |
| **Game Log** (desktop only) | Star Citizen's own log, read live: `StarCitizen\LIVE\Game.log` (PTU and other channels too), the same lines as the in-game `~` console. **Events** lists what happened this session (sign-in, server, places and jurisdictions, quantum trips, contracts and objectives, being downed, party, boarding ships, ships destroyed, shop purchases, crimes) with filters, and **This session** sums it up. **Console** shows every line; the search box covers the whole file and highlights the matches (Ctrl+F). **Earlier sessions** opens old logs from `logbackups`, and **Set folder** points it at a game installed somewhere unusual. It only reads the text file the game writes, never the game itself, so Easy Anti-Cheat isn't involved. |
| **Wikelo** | All Wikelo Emporium trades (ships, vehicles, armour, weapons, favors): the reward, what to bring and where to get it. Track trades, count what you have, and copy a shopping list of what is still needed. |

---

## Search, the AI and the in-game helper

### Search (Ctrl+K)

Ctrl+K, or the magnifier at the top of the rail, searches everything the app holds: pages, ships, components, blueprints, commodities, ores, mining spots, Wikelo trades, planets, moons and places, and the crew's missions. Each result opens the right tab on the right item. It forgives typos and plurals.

### Dead Orbit AI (Ctrl+J)

A chat panel that answers questions from the app's own data. Open it with Ctrl+J, the sparkle button on the rail, or **Ask the AI** in the search box. Some things to ask:

- "where do I sell laranite?", "best commodity run", "best legal route in Stanton with 200k"
- "how do I craft a P4-AR?", "how do I get the greatsword blueprint?"
- "Cutlass Black vs Freelancer", "fastest fighter", "dps of a gladius"
- "best ore to mine", "best refinery for quantainium"
- "what does Wikelo want for the Meteor?"
- "what time is it in Lorville?", "is it day at Area18?", "where is Port Tressler?", "what's on Daymar?"
- "when does the exec hangar open next?", "what are the odds of the guardian in the exec hangar?", "where is compboard 5?", "where do I get a red keycard?"
- "when is the next mission?", "what do we still need?", "what ships do I have?"

Follow-ups work ("where do I sell it?"). Each answer has an **Open in …** button, suggested next questions, and "How I worked it out" for answers that are worked out from the data.

**Voice:** click the mic beside the box (or press Ctrl+M) and ask out loud. It stops listening a moment after you stop talking (or click the mic again), shows what it heard, and reads the answer aloud. The speaker button at the top turns reading aloud off; every answer also has a small speaker button to hear it. Your voice is turned into text on your own device by a speech model built into the app, and on the desktop app the answers are read in the voice picked in **Settings → Voice alerts** (Emma, Heart, George, Michael or Atlas), made on your own computer; the first words take a few seconds. The phone app, and a computer where that can't run, use the system's own voice. Nothing you say is sent anywhere. The first time you use the mic Windows may ask to allow the microphone (**Settings → Privacy & security → Microphone → Let desktop apps access your microphone**).

The AI runs entirely on your computer with no internet. A small built-in model (SmolLM2-135M) only works out what kind of question was asked. The answer itself always comes from the app's data, so it does not make things up. When the app doesn't know, it says so.

### In-game helper (Ctrl+Shift+Space)

Ctrl+Shift+Space, even while in a game, pops up a small always-on-top window with the AI and search. The same key, Esc, or clicking back into the game hides it. Change it in **Settings → In-game Helper**: on or off, the hotkey (any key, see Settings → Hotkeys), opacity, and whether it hides when you click away.

- It is an ordinary window of this app. It never reads, injects into or draws inside a game, so Easy Anti-Cheat has nothing to see.
- It shows over games in **Borderless** or **Windowed** mode. Nothing can show over exclusive full screen.
- Star Citizen swallows normal hotkeys, so on Windows a tiny key watcher reads only the keyboard state to notice the key.

### Discord bot

Lets people in your Discord server ask the Dead Orbit AI. It answers while Dead Orbit is open on the PC where it is set up.

1. Open **Settings → Discord Bot** and click **Open Developer Portal**. Sign in to Discord there, click **New Application** and give it a name (for example Dead Orbit).
2. On the application's **Bot** page, click **Reset Token**, then **Copy**. Paste it into the token box in Dead Orbit and click **Save token**. Treat the token like a password: anyone who has it can run your bot. It is kept encrypted on your PC and is only ever sent to Discord.
3. Turn on **Bot on**. When it says Online, click **Invite to a server**, pick your server and click Authorize.

**/ask around the clock (optional).** `/ask` can also be answered by a small function in your Supabase project, so it works while Dead Orbit is closed and your PC is off. Mentions and DMs still need the app open. It holds no bot token and no crew data: Discord signs every question with the application's public key, and the function checks that. To set it up, deploy `supabase/functions/discord` (see the developer notes) and paste its address, `https://<project>.supabase.co/functions/v1/discord`, into **Interactions Endpoint URL** on the application's General Information page. To go back to answering `/ask` only from the app, clear that box.

Then in Discord type **/ask** and your question, mention the bot (`@Dead Orbit where do I sell laranite?`), or send it a direct message. Follow-ups like "where can I buy it?" work for each person. It answers game questions only (ships, trade, mining, crafting, parts, Wikelo). Questions about your crew's missions, members, requests or fleets get "that stays inside the Dead Orbit app". One question every few seconds per person. No special intents need switching on in the Developer Portal. **Remove token** in Settings takes it offline and deletes the token from your PC.

---

## Crews, ranks and sync

### Ranks

| Rank | Can do by default |
| --- | --- |
| Recruit | RSVP, chat, post and claim crew requests |
| Squad Leader | + commit supplies |
| Captain | + add, edit and remove supplies; create missions (and edit or scrub their own) |
| Commander | + invite crew; delete others' messages and requests |
| General / Administrator | everything, and they are the only ranks that assign ranks or grant and remove single permissions |

A mission can only be edited or scrubbed by the person who made it, or by a General or Administrator. A supply item added by a higher rank can only be changed by that rank or higher. Anyone can still commit to supplies.

### Blocking someone

A General or Administrator can lock someone out of Dead Orbit for misusing it. This needs an internet crew whose server has the setup SQL from 1.22 or later (see "Good to know" below).

1. On the **Crew Roster**, open **Rank & permissions** on their card and click **Block**.
2. Type a reason if you like (they will see it). Leave **Also change the invite code** ticked so old codes stop working.

Within about 15 seconds their computer and phone apps show only a locked screen with the reason, and the crew server refuses everything from their login. Signing in again, the same email, and joining again from the same device are refused too. What they posted stays, and their claimed requests and cargo jobs are freed. To let them back, open the **Blocked** tab on the Crew Roster and click **Unblock**: they return with the same profile and rank.

Only an Administrator can block a General or an Administrator, and nobody can block themselves. If someone blocks the crew's owner, the owner can undo every block in the Supabase SQL Editor with `select dorb_unblock(id) from crew_blocks;`.

Limits to know:

- It covers people who joined your crew. Their app locks from Dead Orbit 1.22 on; an older app doesn't show the locked screen, but the server still shuts it out of the crew.
- Someone who erases the app's data can open Dead Orbit again for the public game tools (ships, DPS, trade), without the crew.
- Someone with a new device, a new login and a current invite code can join again, so be careful who gets new codes.

### Two ways to share data

- **LAN (same network).** In **Settings → LAN Sync**, turn it on with a crew passcode. Copies on the same network with the same passcode find each other and sync. Everything sent is encrypted with the passcode. Windows asks to allow it through the firewall the first time.
- **Internet (invite codes).** The crew's leader sets up a free Supabase project once (see below), then hands out invite codes. Members can be anywhere. Changes sync every 15 seconds, and chat every 3 seconds while Comms is open.

You can use either, or both.

### Online / Offline

The button in the top bar. Anyone seen in the last 2.5 minutes shows as online in the Crew roster and Comms.

---

## Setting up an internet crew (Supabase)

Each crew runs its **own** free Supabase project. Nothing about any crew's project is built into the app: the leader types the project's address and key in once. So handing someone the exe never gives them access to your crew. Another crew follows the same steps with its own project.

### The crew leader, once (about 10 minutes)

1. Sign up at [supabase.com](https://supabase.com) and create a **New project**. The free plan is enough.
2. On Dead Orbit's first screen, open **Start a new crew** and click **Copy setup SQL**. In Supabase, open **SQL Editor → New query**, paste it and click **Run**. Leave the role next to Run on **postgres**. If Supabase asks, pick **Run with RLS** (the SQL turns Row Level Security on itself, so either works), and if it warns about a "destructive operation", click **Run this query**: it only replaces the rules, not your crew's data. It should say "Success", or show one row reading **linked** (the last line linking your login).
3. In Supabase, open **Authentication → Sign In / Providers**. Turn **Confirm email** off, so members can join right away without opening an email first.
4. Open **Project Settings → API** and copy the **Project URL** and the **anon public** key. (Never use the `service_role` key.)
5. Back in **Start a new crew**, paste the URL and key, type a crew name and pick your login email and password, and click **Create crew**. Dead Orbit opens.

### Inviting people

1. **Crew → Invite → Generate invite code → Copy code.** Commanders and above can do this.
2. Send the code and `DeadOrbit.exe`.
3. They paste the code on the first screen, pick an email and a password, type their name and click **Join crew**.
4. To use the same profile on another device, they enter an invite code and the same login there, with the name left empty.

### Good to know

- **Keep invite codes private.** A code holds the project's details, and anyone with it can join.
- **The free plan pauses** a project after about a week with no activity. Opening it in the Supabase dashboard wakes it up.
- **After an update that adds crew features or changes rank rules** (like 1.12), a General or Administrator copies the setup SQL again and runs it the same way. It only adds what is missing and replaces the rules; crew data is kept. Until then the server keeps the old rules.
- **Everyone needs a login linked within 24 hours** (setup SQL from 1.13 on). Someone who joined with just an invite code and saved no email login is taken off the crew 24 hours after joining, and a profile no login is linked to (for example one added with **Enlist**) is removed 24 hours after it was made. Email logins are never removed, and a profile a General or Administrator pressed **Reset login** on waits for its relink. People already on the crew when the SQL is first run get 24 hours from then.
- **Crew Roster → Sync** fetches the newest roster right away (it also syncs on its own every 15 seconds).
- **Oldest version allowed** (setup SQL from 1.23 on): Settings → Internet Crew Link. You can't pick a version newer than your own. To undo it from Supabase: `update crew_meta set min_version = '';`
- **Remove ends the login** with the setup SQL from 1.24 on, and changes the invite code. With an older server only the name leaves the roster.
- **Forgotten passwords** (setup SQL from 1.32 on): a General or Administrator presses **Reset password** on the person's card and sends them the one-time code; they use **Forgot your password?** on the sign-in screen. Supabase sends no email for this.
- **Blocking needs the setup SQL from 1.22 on.** Copy it again from Settings and run it once. Until then the Block button tells you to.
- **Ranks are enforced by the crew server** (setup SQL from 1.03 on). Each login is linked to one crew profile, and every change is checked against that profile's rank. A modified app can't get around it. Settings → Internet Crew Link shows whether your server checks ranks.

The full guide is in [docs/Internet_Setup.md](docs/Internet_Setup.md).

---

## Settings and the look

**Settings** (Command Console) holds:

- **Theme Selection:** 6 basic themes for everyone, 57 special ones (among them **Rainbow RGB** and **Donor Gold**) for people who donated (an Administrator turns them on per person on the Crew Roster), plus any accent colour, and the background: Stars, or Planet (a slowly turning ringed planet and moon).
- **Your Name & Callsign:** change them once every 24 hours.
- **Display & Controls:** interface size, panel darkness, star density, sound volume, neon glow, animations, the 12/24-hour clock, the starship cursor and enemy ships.
- **Notifications:** default alerts for new missions at T-minus milestones, in the app and on the desktop.
- **Tab Bar:** hide tabs and pick the start tab.
- **In-game Helper**, **LAN Sync** and **Internet Crew Link** (see above).
- **Data Vault:** where the data is kept, with a button to open the folder, the app's version and updates.

### The starship cursor and enemy ships

With the starship cursor on, the mouse is a small fighter. **Click** fires twin lasers, holding still fires faster, and a double-click does a barrel roll. With enemy ships on (the ship button at the top turns them on and off), a red raider flies in every minute or so. Three laser hits destroy it, or **right-click** to fire a missile that locks onto the nearest enemy and kills it in one hit. Shots never click anything on the page underneath, and the text cursor still shows in text boxes.

---

## Keeping the game data up to date

The Star Citizen data (ships, parts, loadouts, mining, crafting, blueprints, Wikelo) is bundled with the app and works offline. After a game patch, the **Update data** button on the DPS, Mining, Ships, Parts, Find It, Crafting, Wikelo, Blueprints and Locations tabs downloads fresh data. The app checks that the new data loads and isn't much smaller than the current data, saves it in your profile and reloads. Trade prices and the Executive Hangar timer refresh by themselves. Ship pictures come with the app, not with **Update data**: a brand-new ship shows a plain icon until an app update adds its picture.

Sources: UEX (uexcorp.space), erkul.games, scminer.rocks, sccrafter.com, starcitizen.tools, citadelsc.com, sc-toolbox.com, sc-craft.tools, Arkanis (exec.arkanis.cc), and for Locations the Murphy Exploration Group's place and planet data as published by VerseTime (github.com/dydrmr/VerseTime). Dead Orbit uses only that data, with credit; its own day-and-night maths is written from scratch.

Ship pictures: the [Star Citizen Wiki](https://starcitizen.tools). Most are Cloud Imperium's own art; the rest were made by players and shared under Creative Commons licences. The app names the owner or maker under each picture, with a link to its wiki page.

Dead Orbit is an unofficial Star Citizen fan app, not affiliated with the Cloud Imperium group of companies.

---

## Your data and privacy

- All data is kept on your computer in an **AES-256 encrypted** database. Its key is protected by Windows (DPAPI), the macOS Keychain or the Linux keyring. On a Linux desktop with no keyring the file is still encrypted, but the key sits beside it, and Settings → Data Vault says so.
- Where it lives: `%APPDATA%\DeadOrbit` on Windows, `~/.config/DeadOrbit` on Linux. **Settings → Data Vault → Open data folder** opens it.
- Private messages and request chats are hidden by the app from everyone but the people in them (and Generals and Administrators). They travel with the crew's synced data like everything else, so they are private in the app, not end-to-end encrypted.
- The Game Log reads Star Citizen's log file on your computer and never sends it anywhere.
- The Discord bot, when you turn it on, connects only to Discord. It shares nothing but its answers to game questions; the crew's own data never goes to Discord.
- Voice questions are turned into text on your own computer or phone. The microphone is only on while the mic button is lit, and no audio is saved or sent.
- Nothing leaves your computer unless you turn on LAN sync or the internet crew link. The AI works offline. The data tabs only download from the public sites above when you refresh them.

---

## Keyboard and mouse

| Key | Does |
| --- | --- |
| Ctrl+K | Search everything |
| Ctrl+J | Open or close Dead Orbit AI |
| Ctrl+M | Ask the AI out loud (in the AI panel) |
| Ctrl+Shift+Space | Show or hide the in-game helper |
| Ctrl+Shift+A | Talk to the AI, also in the game |
| Ctrl+N | New mission |
| Ctrl+F | Search the Game Log |
| F11 | Launch Mode (full-screen countdown) |
| Esc | Leave Launch Mode, close the search or the helper |
| Click | Fire lasers (starship cursor on) |
| Right-click | Fire a lock-on missile (enemy ships on) |

---

## For developers

Electron 41, plain JavaScript, no framework. The phone web app shares the same screens.

### Run and build

```powershell
npm install
node scripts/vendor-voice.js
npm start
```

`scripts/vendor-voice.js` copies the voice engine and model into `src/ui/voice` (git-ignored), so they ship inside the exe and the phone app. Run it before any build. It needs the model in `models\whisper-tiny.en` (see The built-in AI below).

Windows portable exe (output `dist\DeadOrbit.exe`). Build the two small helpers first; they use the C# compiler that ships with Windows (the second also needs the Windows SDK):

```powershell
node scripts/build-keywatch.js
node scripts/build-maphand.js
npm run dist
```

Linux (x64) from Windows. electron-builder's own tar.gz loses the executable bits, so build the folder, copy in `linux/README-LINUX.txt` and `linux/start-dead-orbit.sh`, and pack it with the helper script:

```powershell
npx electron-builder --linux dir --x64 --config.directories.output=dist-linux
copy linux\README-LINUX.txt,linux\start-dead-orbit.sh dist-linux\linux-unpacked
node scripts/pack-linux.js dist-linux\linux-unpacked dist-linux\DeadOrbit-linux-x64.tar.gz DeadOrbit
```

On Linux itself: `linux/setup.sh`, `linux/dev.sh` and `linux/build.sh` (see [LINUX-DEV.md](LINUX-DEV.md)). A macOS build (`electron-builder --mac`) has to be run on a Mac.

### Project layout

| Path | What |
| --- | --- |
| `main.js` | Electron main process: windows, the in-game helper, notifications, IPC, taskbar identity, data-file overrides |
| `preload.js` | The `orbit` bridge between the page and the main process |
| `src/core/api.js` | Every app action (shared by desktop and web), with permission checks |
| `src/core/data-update.js` | The in-app **Update data** runner |
| `src/core/game-log.js` | Follows Star Citizen's `Game.log`: finds the install, reads new lines, turns them into events, whole-file search, earlier sessions |
| `src/database/db.js` | Encrypted SQLite storage |
| `src/logic/*` | Events, countdown, supplies, users and ranks, RSVPs, messages (crew, mission, direct, request chats, announcements), requests, challenges, fleet, presence, trade and hangar fetches |
| `src/logic/sync/lan.js` | LAN sync |
| `src/logic/sync/cloud.js` | Internet crew link (Supabase) |
| `src/logic/sync/schema-sql.js` | The setup SQL inside the app (generated, see below) |
| `src/logic/ai/brain.js` | The built-in model |
| `src/ui/<screen>/` | One folder per screen |
| `src/ui/helper/` | The in-game helper page |
| `src/ui/shared/` | App shell, shared controls (`ui.js`), effects and sounds (`fx.js`), starship cursor and missiles (`cursor.js`), themes, search, assistant, AI chat, and the bundled data files (`*-data.js`) |
| `src/ui/shared/ship-pics/` | A picture of every ship; who made each one and its licence are in `ship-pics.js` beside it, and `ship-pic.js` shows them |
| `src/assets/logo/` | The emblem: `icon.ico` (exe and window), `icon.png`, `emblem-128.png` (top bar) |
| `native/keywatch.cs` | The helper's key watcher (built to `keywatch.exe`) |
| `native/maphand.cs` | Sets a course on the game's star map when you ask the AI to (built to `maphand.exe`) |
| `scripts/` | Builds, data updaters, the capture tool |
| `docs/` | `Internet_Setup.md`, `supabase_schema.sql`, requirements, branding and mockups |
| `tests/` | Tests |

### Internet crew link

The Supabase schema is `docs/supabase_schema.sql`. The `docs` folder is not packed into the exe, so the app carries a generated copy in `src/logic/sync/schema-sql.js`, served by the `cloud.schemaSql` action to the **Copy setup SQL** button. After editing the `.sql` file, run:

```powershell
node scripts/make-schema-sql.js
```

`tests/logic.test.js` fails if the two drift apart. The project URL and anon key are entered at runtime and kept in the encrypted database. Invite codes carry the URL, anon key, crew secret and crew name.

### Discord bot

- `src/logic/discord/bot.js`: Discord's gateway (v10, JSON) over Electron's built-in WebSocket plus REST via fetch: no package. Intents are guilds, guild messages and direct messages only (no privileged intents: messages that mention the bot and DMs carry their text anyway). It registers a global `/ask` command, answers interactions with a deferred reply then an edit, replies to mentions and DMs, resumes dropped sessions, backs off on reconnects, retries once on 429, and stops on fatal close codes (4004 = token refused). One question every 3 s per user.
- The token is saved with `discord.setToken` into the local settings table (inside the encrypted database, not synced) and never returned to the window. Invite permissions: View Channel, Send Messages, Read Message History (68608).
- Answers: main.js runs `window.DiscordAnswer` (src/ui/shared/discord-answer.js) in the main window: `Assistant.ask` with `{ public: true }` inside `Search.withoutCrew`, so crewData and myFleet are skipped and missions leave search results; the HTML answer becomes Discord markdown.
- `DEADORBIT_DISCORD_API` points the bot at a fake server for tests (test runs never connect otherwise).
- 24/7 `/ask`: `supabase/functions/discord` is a Supabase Edge Function that Discord calls over HTTP (the application's Interactions Endpoint URL). `handler.js` checks the Ed25519 signature with `DISCORD_PUBLIC_KEY` (a function secret: the application's Public Key), answers PING, replies "thinking" (type 5) at once and edits in the answer through the interaction's webhook (no bot token). `engine.js` is generated by `node scripts/build-discord-fn.js`: the same data and assistant files the AI panel uses, each wrapped with a stand-in window, plus `discord-answer.js` (its HTML-to-markdown is plain text code, no DOM). Once the endpoint URL is set, Discord sends `/ask` there instead of the gateway; the app's bot still handles mentions and DMs while open.
- Deploy (needs `npx supabase login` once): `node scripts/build-discord-fn.js`, then `npx supabase functions deploy discord --remote=<ref> --no-verify-jwt --use-api` and `npx supabase secrets set DISCORD_PUBLIC_KEY=<public key> --remote=<ref>`. The game data is packed in, so redeploy after the data files change.

### The built-in AI

- **Model:** SmolLM2-135M-Instruct, Q4_K_M GGUF (105 MB, Apache 2.0), from huggingface.co/bartowski/SmolLM2-135M-Instruct-GGUF, sha256 `2e8040ceae7815abe0dcb3540b9995eaa1fa0d2ca9e797d0a635ae4433c68c2d`. Kept in `models\` (git-ignored) and shipped as `resources\models` (extraResources).
- **Engine:** node-llama-cpp (MIT), CPU only, in the main process (`src/logic/ai/brain.js`, IPC `ai`). Its binaries are unpacked from the asar (`asarUnpack`). Install with `npm install --omit=optional` plus `@node-llama-cpp/win-x64`, so the CUDA and Vulkan builds are not pulled in.
- **Spoken alerts:** recorded with Kokoro-82M (hexgrad, Apache 2.0). Only the recordings are in the app; `scripts/record-alert-voices.js` and `scripts/pack-alert-voices.js` make them.
- **Voice that reads answers (desktop):** Kokoro-82M (hexgrad, Apache 2.0), the 8-bit ONNX export and all 28 English voices from huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX, in `models\kokoro-82m` (git-ignored: `tokenizer.json`, `onnx/model_quantized.onnx`, `voices/*.bin`), on ONNX Runtime (`onnxruntime-node`, MIT, CPU), shipped as `resources\voice` (extraResources). It runs in a low-priority process of its own (`src/voice-engine/speaker.js`, kept by `src/core/answer-voice.js`) that closes after two quiet minutes. Words become speech sounds in `src/core/say-text.js` with word lists from misaki (hexgrad, Apache 2.0; `scripts/build-say-dict.js` makes `say-dict.json.gz`). Atlas's effect is `src/voice-engine/atlas.js`, the same steps as `scripts/atlas-voice.py`.
- **Voice model:** Whisper tiny English (OpenAI, MIT), the 8-bit ONNX export from huggingface.co/Xenova/whisper-tiny.en (`onnx/encoder_model_quantized.onnx`, `onnx/decoder_model_merged_quantized.onnx` and the JSON/tokenizer files beside them, about 42 MB). Kept in `models\whisper-tiny.en` (git-ignored).
- **Voice engine:** transformers.js (`@huggingface/transformers`, Apache 2.0) with ONNX Runtime Web (MIT), CPU WebAssembly build, single-threaded, in the page (`src/ui/voice/voice.js`). Recording stops on a moment of quiet; the transcript is matched by sound against `Search.names()` so Star Citizen names come out right. On the phone app answers are read with the browser's `speechSynthesis`; the desktop app only falls back to it. The phone app's service worker keeps the voice files in their own cache (`deadorbit-voice-…`), fetched on first use, so app updates don't download them again.
- **How it's used:** a model this small invents facts when it writes freely, so it never writes the answer. It turns the question into a meaning vector to tell what is being asked when cue words don't settle it. Search finds the thing, and `src/ui/shared/assistant.js` writes the answer from the app's data.

### Windows icons and the taskbar

The exe, the windows and the taskbar all use `src/assets/logo/icon.ico`. `main.js` sets the AppUserModelID `com.deadorbit.desktop` and, per window, `setAppDetails` with the exe as the relaunch icon (the portable exe's real path comes from `PORTABLE_EXECUTABLE_FILE`). Windows caches taskbar icons per AppUserModelID, so changing the icon may need a new ID.

### Game data scripts

The **Update data** buttons run these same scripts. `main.js` serves the downloaded files from `<profile>/data/` in place of the bundled ones until a newer build ships different bundled data. From a terminal:

```powershell
node scripts/update-mining.js       # scminer.rocks: ores, locations, refineries, lasers, modules, gadgets
node scripts/update-ship-pictures.js # Star Citizen Wiki: a picture for every new ship, with who made it and its licence (--all: every ship again)
node scripts/update-ship-shops.js   # erkul.games: ships and the shops that sell or rent them (prices from UEX)
node scripts/update-ships.js        # starcitizen.tools: the mission fleet ship list
node scripts/update-crafting.js     # sccrafter.com: crafting blueprints, materials and reward missions
node scripts/update-components.js   # erkul.games Component Finder: ship components, stats, shops and prices
node scripts/update-items.js        # UEX items: every item, the shops that sell or buy it and the prices (Find It)
node scripts/game-kit.js            # handheld guns and armor for the Gear tab (from the game files)
node scripts/update-loadouts.js     # erkul.games ship loadouts + item stats for the DPS Calculator (then game-ships, game-special-ships, game-parts, game-looks)
node scripts/update-commodities.js  # UEX commodity prices snapshot for the Trade tab (it also fetches live)
node scripts/update-wikelo.js       # citadelsc.com: Wikelo Emporium trades and the items they ask for
node scripts/update-locations.js    # VerseTime (Murphy Exploration Group) places and planets + UEX services + Star Citizen Wiki lore
node scripts/update-blueprints.js   # sc-toolbox.com + sc-craft.tools, cross-checked (report: scripts/blueprint-crosscheck.txt)
```

Fact-check (2026-12-06): crafting, commodities, components and ships were compared with Citadel (game data 4.10.3), with starcitizen.tools or UEX as the tie-breaker. Values were fixed only where two sources agree against ours: `FIX` in `scripts/update-components.js`, `CARGO_FIX` in `scripts/update-ships.js`, `SCU_FIX` in `src/logic/trade/uex.js`, and `cleanName` / `missionName` in `scripts/update-crafting.js`. The Mining Survey's cheat sheet also carries hand-entered extras from the crew's Ironanvil Gaming sheet at the top of `src/ui/mining/mining.js`.

### Storage and security

- SQLite through sql.js (WebAssembly), so no native module has to be rebuilt per platform. Tables: `events`, `items`, `users`, `countdown_meta`, `rsvps`, `messages`, `requests`, `settings`.
- The file is AES-256-GCM encrypted. Its random key is protected by the OS keystore through Electron's `safeStorage`.
- Permission checks run in the main process, not just the UI. On the internet crew link the server checks them again (`dorb_guard` in `docs/supabase_schema.sql`), so a modified copy can't change anything its rank doesn't allow. LAN sync and a single offline copy rely on the app's own checks.

### Sync details

- **LAN:** UDP broadcast discovery on port 47801, data over HTTP on port 47810 (or the next free one), AES-256-GCM with a key derived from the passcode, last-writer-wins, deletes sync too.
- **Internet:** sync every 15 s, every 3 s for chat while Comms is open, and about a second after a message or RSVP. Presence heartbeats every minute.

### Performance

While Star Citizen runs the app goes to its lightest level by itself (Settings › Display & Controls › **Go easy while Star Citizen runs**, on by default): the background, the small moving parts and Rainbow RGB stand still, no glows, simpler 3D ships. Enemy ships still come while you use the app and are gone when you go back to the game. It goes back when the game closes.

The starfield redraws at most 30 times a second (60 in Launch Mode warp) and stops when the window is hidden or Animations is off; endless CSS loops move in the same redraw, and pause while another window is active. The starship cursor draws on a small canvas that follows it, and on the whole window only while there is shooting; at most 120 redraws a second, none once it has parked. Overlay cards are written at most four times a second and only when they change. The AI model loads with the first question that needs it and leaves the memory after 10 quiet minutes. Panels use no backdrop blur. Dev bench: `DEADORBIT_CAPTURE=<dir> DEADORBIT_BENCH=6 DEADORBIT_REAL=1 [DEADORBIT_FOCUS=1] DEADORBIT_SIZE=3440x1400` runs a real GPU window off screen and writes per-screen CPU use to `bench.txt`. `DEADORBIT_COST=<steps.js>` does the same for a row of situations with every process apart, graphics card use and memory (`scripts/cost.js`).

### Phone web app

Every screen also builds into an installable web app for iPhone and Android at <https://gmoney8129.github.io/dead-orbit/>. Its data is encrypted in the phone's browser storage, it opens offline, and it joins a crew with an invite code. It leaves out LAN sync, the in-game helper, the AI model (questions are read by their wording, as on Linux) and the **Update data** buttons (new data comes with each published version).

`node scripts/build-web.js` writes `web-dist\`, `node scripts/deploy-web.js` publishes it to GitHub Pages, and `node scripts/serve-web.js` serves it locally at <http://localhost:8090>. Phones switch to a new version the next time the app is opened. esbuild needs its `@esbuild/win32-x64` package, which `npm install --omit=optional` leaves out.

### Tests

```powershell
node tests/logic.test.js
node --test tests/
```

- `tests/logic.test.js`: crew requests, ranks and permissions, milestones, supplies, RSVPs, Comms, invite codes, internet sync against a mock Supabase server, the encrypted file, LAN sync between two databases, and the setup SQL copy.
- `tests/assistant.test.js`: search and the assistant on the real data, without the model, including the 150-question exam round.
- `tests/server-ranks.test.js`: the crew server's rank checks on a real Postgres (PGlite) set up like Supabase. A modified app tries to promote itself, post announcements, write as someone else, read private chats and take over profiles.
- `tests/server-crew.test.js`: the real app syncing a whole crew through that server: everything a rank allows still works, changes a modified app writes into its own database go nowhere, and the upgrade from a 1.02 crew.
- `tests/discord-fn.test.js`: the Supabase function with signed fake requests (wrong, missing or tampered signatures refused, PING, `/ask` deferred then edited, per-person limit, clipping, Discord's 429) and the packed engine answering from the data with crew questions kept private.
- `tests/discord.test.js`: the bot against a fake Discord (`tests/helpers/fake-discord.js`, REST plus a gateway on a tiny built-in WebSocket server): logging in, `/ask`, mentions and DMs, the per-person limit, a refused token, resuming after a dropped connection, stopping.
- `tests/voice.test.js`: the sound-alike fixes for what the speech model hears ("Lara Knight" → Laranite) on the real data, and that ordinary questions are left alone.
- `tests/gamelog-challenges.test.js`: reading a growing `Game.log` (new launches, earlier sessions, search) and challenges (who may accept, call off and record, the board, pings).
- The rest cover the DPS power maths, fleet, hangar timing, trade, Wikelo, presence, the helper and data updates.

AI exams (not part of `npm test`; each prints a score per tab and the questions it missed):

- `node scripts/exam-10000.js [Tab_Name ...] [--seed N] [-v]`: 10,000 different questions for every tab (every ship, part, item, ore, commodity, blueprint, Wikelo trade, the Executive Hangar, and a made-up crew), typed the ways people type. The data tabs are slow, so run them in a few processes at once.
- `node scripts/exam-50000.js [Tab_Name ...] [--n 50000] [--jobs 6] [--fails file]`: 50,000 different questions for each of the 24 tabs (1.2 million in all, none asked twice anywhere in the exam), about a third with a slight spelling mistake and many less specific ones ("cutlass price", "missions?", "crew"). `--jobs` splits the tabs over that many low-priority processes (about 40 minutes for the whole exam with 6). Last full run: 99.996%. `--save exam-questions` writes the questions to one text file per tab instead of asking them (about 2 minutes).
- `node scripts/exam-tabs.js <seed>` (100 how-to questions over every tab) and `node scripts/exam-items.js <seed>` (100 Find It item questions).

`scripts/capture.js` seeds a throwaway profile, renders every screen off screen and saves screenshots:

```powershell
$env:DEADORBIT_PROFILE='capture'; $env:DEADORBIT_CAPTURE="$PWD\shots"; npx electron .
```

`DEADORBIT_VIEWS` limits it to some screens and `DEADORBIT_EXTRA` adds scripted steps (`name::js;;name::js`). Add `DEADORBIT_PAGE=helper` (with `DEADORBIT_SIZE=460x660`) to shoot the helper page, or `DEADORBIT_HELPERTEST=1` to build the real helper window off screen. Test runs never register the hotkey or touch the taskbar.
