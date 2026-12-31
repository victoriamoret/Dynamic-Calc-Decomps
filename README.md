<img width="1786" alt="Screen Shot 2024-02-20 at 2 00 43 PM" src="https://github.com/hzla/Dynamic-Calc/assets/5680299/1f8cb136-dfb7-4482-88fc-98ba0b0a458b">

# Dynamic Calc
A showdown calculator fork with dynamic data source loading and expanded features for nuzlockes

## Radical Red additions (this fork)
A fork of [hzla/Dynamic-Calc-Decomps](https://github.com/hzla/Dynamic-Calc-Decomps) with extra help for **Radical Red 4.1, normal mode**. Other games keep working as in the original.

**[Open the Radical Red calculator](https://victoriamoret.github.io/Dynamic-Calc-Decomps/?data=ced457ba9aa55731616c&dmgGen=8&gen=8&types=6&evs=0&view=calculator)**

Everything below works in both the classic and the Gen 5 look.

### Pokémon details
- Weaknesses, resistances and immunities on both your Pokémon and the opponent's, counting abilities such as Levitate and items such as Air Balloon
- Types on the opponent's team cards
- Tooltips that explain moves, abilities and held items

### Damage preview on the opponent's team
Hover a Pokémon in the opponent's team to see, without switching:
- its types, ability, item, weaknesses and resistances
- the damage your current Pokémon's moves do to it, and the damage its moves do to yours. Red knocks out on every roll, orange only on a high one

The preview counts the weather or terrain the opponent's ability would bring, and follows the calculator's EV setting.

### Moves
- The move list suggests the moves a Pokémon can learn: level-up, TM, tutor and egg moves
- **Possible 1HKO**, on top of the list, repeats the learnable moves whose highest roll does more than 90% of the target's remaining HP. The ones that knock out on every roll are marked in red
- TM tooltips say where the TM is found and how far into the game. Once your save is loaded, moves whose TM you own get a ✓
- The move and ability lists are bigger, and never taller than the window
- In the classic look, move rows show the type colour, type label and damage, like the Gen 5 look

### Your box
- A second search under the box's search bar: pick any move, with autocomplete, and the Pokémon that know it or can learn it are highlighted and counted. Two checkboxes, remembered across reloads, set whether egg moves (off by default) and tutor moves (on by default) count. With both searches filled in, only Pokémon matching both are highlighted

### Randomised saves
- The ability list suggests the abilities a Pokémon can have, including randomised ones worked out from your save
- Randomised learnsets are supported too, but not yet tested on a real save that uses them

### Weather and terrain
- The page background follows the active weather, terrain and gravity. With weather and terrain together, it is split diagonally by a bright line
- Each terrain has its own pattern: bolts, grass, fairies or rings. Labels name the active weather and terrain
- Terrain abilities such as Electric Surge now set their terrain, on both sides
- Switching your Pokémon clears what its ability set. Weather and terrain you clicked stay until you remove them

### Fixes
- Imposter (Ditto) also copies the target's types, weight and ability, not only its stats and moves. Its weaknesses are those of the Pokémon it copies
- Missing Pokémon and item pictures filled in
- Damage percentages no longer lose a zero in narrow windows (130% was shown as 13%)
- The original site's analytics are removed

### Good to know
- Opponents' abilities come from the standard trainer data, not from a randomised save
- Once Ditto is on the field, its move rows still say Transform, though the damage uses the copied moves
- Knock-out colours only look at damage, not at accuracy or items such as Focus Sash
- Your save is read in your browser

### For developers
- `js/calc_ui/rr_helper.js` and `css/rr_helper.css` hold most of the additions. They load only for Radical Red
- `python3 rr_helper/serve.py` runs the calculator locally
- `rr_helper/build_data.js` rebuilds the move, ability, item and TM data, and `rr_helper/build_sprites.js` the added pictures, both from the Radical Red Pokédex. Each file says how to run it
- After changing a script or stylesheet, raise the `rr-helper` number in `index.html`, `js/calc_ui/calc_assets.js` and `js/calc_ui/rr_helper.js`, so browsers load the new version

### Credits
- Calculator by [hzla](https://github.com/hzla/Dynamic-Calc-Decomps)
- Move, ability, item and TM data and some pictures from the [Radical Red Pokédex](https://github.com/JwowSquared/Radical-Red-Pokedex) by JwowSquared

## Features for Nuzlockers
  
### Imported Set Preview
<img width="854" alt="Screen Shot 2024-02-20 at 2 03 36 PM" src="https://github.com/hzla/Dynamic-Calc/assets/5680299/cccd0ce2-342e-46e4-8d5b-081b0b0a4920">

All imported sets are treated as your box and can be clicked to be quickly loaded into the left side of the calc

### Enemy Trainer Team Preview
<img width="885" alt="Screen Shot 2024-02-20 at 2 04 29 PM" src="https://github.com/hzla/Dynamic-Calc/assets/5680299/5cb031cb-4859-4acc-a9c3-4c3fe5168abe">

Enemy Trainers have their teams shown on the right side and can be clicked to load into the right side of the calc.

### Switchin Bait Order Preview (Gen 4-9)
On supported games next pokemon to be switched in will always be the left most pokemon in the preview. For gen 4, you will need to make sure you current HP is accurate for full accuracy. In addition, in gen 4, some moves with unconventional damage calculations like grass knot may cause switchin in preview errors. 

### Automatic PKHex move import adjusting
For all games in the romhack dropdown, pkhex imported movesets are autocorrected to the correct moves in game. 

### Hotkeys for common actions

`f` - toggle "F"ield info

`i` - "I"mports set data from clipboard

`c` - toggle all opposing moves "C"rit

`l` - toggle "L"earnset window if available


## Features for Rom Hack Developers

### Load data for any Rom Hack
Host your romhack's data on npoint.io and specify the npoint ID in the url to load it into Dynamic Calc. Example data can be seen [here](https://www.npoint.io/docs/9aa37533b7c000992d92).
Move/Pokemon/Item names use Smogon showdown format and spellings. 

Trainer set names are specified with the following Format `Lvl LEVEL TRAINER_NAME `

### Customize your calc with URL parameters

`data` the npoint data source for your calc

`gen` the movepool and species pool to draw from for your calc

`dmgGen` the damage calc mechanics generation to use

`psSplit=1` enables per-move physical/special categories; `psSplit=0` assigns damaging moves' categories by type, for any mechanics generation. Status moves remain Status. This overrides saved settings and game defaults; without it, existing defaults and saved preferences apply. The Phys/Spec Split menu toggle updates this parameter.

`types` the type chart generation to use

`switchIn` the generation of switchin mechanics to use

### Easy Calc data generation with Pokeweb (Gen 5)

Sync a Black, White, Black 2 or White 2 project from Pokeweb or load its calculator export in Dev Mode. Selecting a trainer loads its configured weather, field and side conditions. The selected Pokémon also starts with its configured HP and status.

Current Pokeweb exports include a versioned `pokewebBattleRules` object inside `backup_data`. The calculator applies supported ability, move and held-item effects to the current matchup, including stat, power and damage modifiers and their conditions. The damage result names effects that need manual adjustment. Set any stat stages, HP, or other conditions that would have changed earlier in the battle before running the calculation.

Generated calculator files include the full ability recipes. Sync uses references for unchanged templates when Pokeweb and the calculator share a catalog fingerprint. The calculator resolves those references before saving the dataset. For effects that depend on earlier actions, use the checkboxes beside the ability dropdown or the **Allies fainted** selector. Hover over a checkbox to see its trigger. The result lists any applied stage changes and identifies effects that need manual adjustment.

To regenerate the calculator catalog and Pokeweb's matching fingerprint, run `npm run calc:abilities:sync -- <calculator-checkout>/calc/mechanics/pokeweb-ability-catalog.js` from Pokeweb. Pass `--check` to verify both files are current.

The legacy exporter is available in [Pokeweb-Live](https://github.com/hzla/Pokeweb-Live).

Use pokeweb `prod-g4` branch for gen 4. Replace all relevant text files in Pokeweb/texts with your rom hack's text files before exporting calc. Adjust Pokeweb/models/trpok.rb for further customization.

Use [this modified pkhex](https://github.com/hzla/pk3ds_for_dynamic_calc) to export a calc for gen 6/7.

## Mastersheet Mode

Warning: Mastersheet mode uses about 500mb of ram and is not recommended for low end computers or mobile devices. 


## Mastersheet
Press tab to switch between calc mode and mastersheet mode


### Trainers

Click on a pokemon icon or name to display it's stats, learnset, and locations found on the side bar

Click on a move name to display it's type, power, accuracy and pp on the sidebar

Click on a trainer icon to switch to calc mode and load the trainer

Trainers highlighted in purple are marked as mandatory.

### Encounters:
Click on a pokemon icon to display it's stats, learnset, and locations found on the side bar

Left click on a pokemon to mark it as a dupe to update the encounter percents

In the sidebar, you can enter a level for repel manips and the percents will update automatically

Click on the grass icon or wave icon to view the raw encounter data


### Side Bar
Type a pokemon or move name to view it's info in the sidebar. Capitalizations don't matter. Use showdown spellings for alt forms. 




## License

This package is distributed under the terms of the MIT License.






