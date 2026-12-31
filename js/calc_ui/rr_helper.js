// Radical Red helper: opponent weaknesses, move/ability tooltips, and dropdown suggestions taken from the
// Radical Red dex (js/data/rr_dex.js) and, for randomized runs, from the uploaded save.
(function () {
    "use strict";

    var dex = window.RR_DEX;
    var $ = window.jQuery;
    if (!dex || !$ || window.rrHelper) return;

    var SAVE_KEY = "rrHelperSave";
    var MOVE_SELECTS = "#p1 select.move-selector, #p2 select.move-selector";
    var ABILITY_SELECTS = "#p1 select.ability, #p2 select.ability";
    var CATEGORIES = ["Physical", "Special", "Status"];
    var ABILITY_SLOTS = ["Hidden", "Ability 1", "Ability 2"]; // the ROM stores the hidden ability first

    function key(name) {
        return String(name || "").normalize("NFD").replace(/[^a-zA-Z0-9]/g, "").toLowerCase();
    }

    function escapeHtml(text) {
        return $("<i>").text(text == null ? "" : text).html();
    }

    // ---------- Dex lookups ----------
    var speciesIds = new Map();
    Object.keys(dex.species).forEach(function (id) {
        var name = key(dex.species[id].n);
        if (!speciesIds.has(name)) speciesIds.set(name, Number(id));
    });
    speciesIds.set("jellicentf", 705);

    var movesByName = new Map();
    Object.keys(dex.moves).forEach(function (id) {
        var name = key(dex.moves[id][0]);
        if (!movesByName.has(name)) movesByName.set(name, dex.moves[id]);
    });

    var abilitiesByName = new Map();
    Object.keys(dex.abilities).forEach(function (id) {
        dex.abilities[id][0].forEach(function (name) { abilitiesByName.set(key(name), dex.abilities[id]); });
    });

    var itemsByName = new Map(Object.keys(dex.items).map(function (name) { return [key(name), dex.items[name]]; }));

    // Move name -> its TM/HM number (0-based, HM01 is 120) and tutor number.
    var tmByMove = new Map();
    Object.keys(dex.tmMoves).forEach(function (index) {
        var move = dex.moves[dex.tmMoves[index]];
        if (move) tmByMove.set(key(move[0]), Number(index));
    });
    var tutorByMove = new Map();
    Object.keys(dex.tutorMoves).forEach(function (index) {
        var move = dex.moves[dex.tutorMoves[index]];
        if (move && dex.places.tutor[index]) tutorByMove.set(key(move[0]), Number(index));
    });

    function tmLabel(index) {
        return index < 120 ? "TM" + String(index + 1).padStart(2, "0") : "HM" + String(index - 119).padStart(2, "0");
    }

    function findMove(name) {
        return movesByName.get(key(name)) || (/^Hidden Power/.test(name) ? movesByName.get("hiddenpower") : undefined);
    }

    // Forms the dex doesn't list separately ("Aegislash-Shield") use their base species.
    function findSpeciesId(name) {
        var parts = String(name || "").split("-");
        for (; parts.length; parts.pop()) {
            var id = speciesIds.get(key(parts.join("-")));
            if (id) return id;
        }
        return null;
    }

    function speciesOfSet(setId) {
        var end = String(setId || "").indexOf(" (");
        return end > 0 ? setId.slice(0, end) : "";
    }

    function panelSpecies(panel) {
        var forme = panel.find("select.forme");
        var name = speciesOfSet(panel.find("input.set-selector").val());
        return (forme.parent().css("display") !== "none" && forme.val()) || name;
    }

    // ---------- Save file ----------
    var saveInfo = null;
    try {
        saveInfo = JSON.parse(localStorage.getItem(SAVE_KEY));
    } catch (error) {
        console.warn("Ignoring the stored Radical Red save details.", error);
    }

    function setSaveInfo(info, fileName) {
        saveInfo = info && info.valid ? Object.assign({ fileName: fileName }, info) : null;
        try {
            if (saveInfo) localStorage.setItem(SAVE_KEY, JSON.stringify(saveInfo));
            else localStorage.removeItem(SAVE_KEY);
        } catch (error) {
            console.warn("Could not store the Radical Red save details.", error);
        }
    }

    // true or false, or null when the save (or its TM pocket) hasn't been read.
    function ownsTm(index) {
        return saveInfo && saveInfo.ownedTms ? saveInfo.ownedTms.indexOf(index) >= 0 : null;
    }

    // Same formula as the game (and the dex site) uses for randomized level-up moves. 165 is Struggle.
    function levelUpMoveId(moveId, speciesId) {
        if (!saveInfo || !saveInfo.randomLearnset || !moveId || moveId === 165) return moveId;
        var pool = saveInfo.restricted ? dex.restrictedMovePool : dex.movePool;
        return pool[(Math.max(1, saveInfo.trainerIdSecret) * speciesId * moveId) % 0x100000000 % pool.length];
    }

    // ---------- What a species can have ----------
    // [{name, source}] in the order: level up, TM, tutor, egg, then moves only a pre-evolution learns.
    function learnableMoves(speciesName) {
        var id = findSpeciesId(speciesName);
        var found = new Map();
        if (!id) return [];
        // Moves are learned before Mega Evolving; the dex lists no TM, tutor or egg moves for these forms.
        if (/-(Mega|Primal)/.test(dex.species[id].n) && dex.species[id].p) id = dex.species[id].p;

        function add(moveId, source) {
            var move = dex.moves[moveId];
            if (!move) return;
            var sources = found.get(move[0]);
            if (!sources) found.set(move[0], [source]);
            else if (sources.indexOf(source) < 0) sources.push(source);
        }

        var mon = dex.species[id];
        mon.l.forEach(function (entry) {
            add(levelUpMoveId(entry[0], id), entry[1] ? "Lv " + entry[1] : "Evolving");
        });
        mon.m.forEach(function (index) {
            add(dex.tmMoves[index], tmLabel(index) + (ownsTm(index) ? " \u2713" : ""));
        });
        mon.t.forEach(function (index) { add(dex.tutorMoves[index], "Tutor"); });
        mon.e.forEach(function (moveId) { add(moveId, "Egg"); });

        var seen = new Set([id]);
        for (var prevo = mon.p; prevo && !seen.has(prevo); prevo = dex.species[prevo].p) {
            seen.add(prevo);
            var own = new Set(found.keys());
            dex.species[prevo].l.forEach(function (entry) {
                var moveId = levelUpMoveId(entry[0], prevo);
                if (dex.moves[moveId] && !own.has(dex.moves[moveId][0])) add(moveId, dex.species[prevo].n + " Lv " + entry[1]);
            });
        }
        return Array.from(found, function (entry) { return { name: entry[0], source: entry[1].join(", ") }; });
    }

    function abilitiesRandomized() {
        return Boolean(saveInfo && saveInfo.randomAbilities && window.radicalRedSaveReader);
    }

    // [{names, source}]; names holds the ability's name, then its other names in case the calculator lacks the first.
    function possibleAbilities(speciesName) {
        var id = findSpeciesId(speciesName);
        if (!id) return [];
        var found = [];
        [1, 2, 0].forEach(function (slot) {
            var ability = dex.species[id].a[slot];
            if (!ability || !ability[0]) return;
            var abilityId = ability[0];
            var nameIndex = ability[1];
            if (abilitiesRandomized()) {
                abilityId = window.radicalRedSaveReader.__test.randomizeAbilityId(
                    saveInfo.trainerIdSecret, saveInfo.restricted, abilityId, id);
                nameIndex = 0;
            }
            if (!dex.abilities[abilityId]) return;
            var names = dex.abilities[abilityId][0];
            var name = names[nameIndex] || names[0];
            var same = found.find(function (entry) { return entry.names[0] === name; });
            if (same) same.source += ", " + ABILITY_SLOTS[slot];
            else found.push({ names: [name].concat(names), source: ABILITY_SLOTS[slot] });
        });
        return found;
    }

    // ---------- Possible one-hit KOs ----------
    var KO_SHARE = 0.9; // of the HP the target has left, on the highest roll

    // Builds the move as picking it in the list would (showMoveExtras in shared_controls.js).
    function buildMove(panel, name, pokemon, hits) {
        var data = moves[name];
        var overrides = { basePower: data.bp, type: data.type };
        if (data.category) overrides.category = data.category;
        return new calc.Move(gen, name, {
            ability: pokemon.ability, item: pokemon.item, species: pokemon.name, isCrit: Boolean(data.willCrit),
            hits: hits || getDefaultMoveHitsForPoke(panel, Object.assign({ name: name }, data)), overrides: overrides
        });
    }

    // Lowest roll, counting every hit as getMaximumResultDamage does.
    function minimumDamage(result, most) {
        return most && result.range()[0] * (most / result.range()[1]);
    }

    // [{name, damage, sure}] of the given moves that could knock out the Pokémon on the other side, strongest first. "sure" ones do
    // so on every roll.
    function possibleKos(panel, names) {
        if (!damageResults) return [];
        var side = panel.is("#p1") ? 0 : 1;
        var pokemon = [createPokemon($("#p1")), createPokemon($("#p2"))];
        var field = createField();
        var hpLeft = pokemon[1 - side].curHP();
        var found = [];
        names = names.filter(function (name) { return moves[name] && moves[name].category !== "Status"; });
        // The calculator works on four moves at a time.
        for (var i = 0; i < names.length; i += 4) {
            var four = [0, 1, 2, 3].map(function (n) { return names[i + n] || names[i]; });
            pokemon[side].moves = four.map(function (name) { return buildMove(panel, name, pokemon[side]); });
            var results = calculateAllMoves(settings.damageGen, pokemon[0], field, pokemon[1], field.clone().swap())[side];
            names.slice(i, i + 4).forEach(function (name, n) {
                var most = getMaximumResultDamage(results[n]);
                if (most <= hpLeft * KO_SHARE) return;
                found.push({ name: name, most: most, sure: minimumDamage(results[n], most) >= hpLeft, damage: results[n].moveDesc("%").replace(/\s*\(.*/, "") });
            });
        }
        return found.sort(function (a, b) { return b.most - a.most; });
    }

    // ---------- Dropdown suggestions ----------
    var openKos = null; // worked out once each time a list opens, not on every letter typed in its search

    // select2 calls this with the options that match the search. Returns them with the suggestions grouped on top.
    function groupResults(select, results) {
        if (results.rrGrouped) return results;
        var isMove = $(select).is(".move-selector");
        var species = panelSpecies($(select).closest(".poke-info"));
        var suggestions = species ? (isMove ? learnableMoves(species) : possibleAbilities(species)) : [];
        if (!suggestions.length) return results;

        var byName = new Map(results.map(function (result) { return [key(result.id), result]; }));
        var used = new Set();
        var suggested = [];
        suggestions.forEach(function (suggestion) {
            var match = (suggestion.names || [suggestion.name]).map(function (name) {
                return byName.get(key(name));
            }).find(Boolean);
            if (!match || used.has(match)) return;
            used.add(match);
            suggested.push(Object.assign({}, match, { rrSource: suggestion.source }));
        });

        // The list opens scrolled to the current choice, so keep that near the top with the suggestions.
        var top = results.filter(function (result) {
            return !used.has(result) && (result.id === select.value || result.id === "(No Move)");
        });
        top.forEach(function (result) { used.add(result); });

        function group(title, children) {
            children.rrGrouped = true;
            return { text: title, children: children };
        }
        var kos = [];
        if (isMove && suggested.length) {
            try {
                var names = suggestions.map(function (suggestion) {
                    var option = Array.from(select.options).find(function (o) { return key(o.value) === key(suggestion.name); });
                    return option && option.value;
                }).filter(Boolean);
                openKos = openKos || possibleKos($(select).closest(".poke-info"), names);
            } catch (error) {
                console.warn("Could not work out the possible one-hit KOs", error);
                openKos = [];
            }
            openKos.forEach(function (ko) {
                var match = suggested.find(function (result) { return result.id === ko.name; });
                if (match) kos.push(Object.assign({}, match, { rrSource: match.rrSource, rrKo: ko }));
            });
        }
        var title = isMove ? species + " can learn" + (saveInfo && saveInfo.randomLearnset ? " (your save)" : "") :
            species + (abilitiesRandomized() ? " in your save" : " abilities");
        var grouped = kos.length ? [group("Possible 1HKO", kos)].concat(top) : top.slice();
        if (suggested.length) grouped.push(group(title, suggested));
        var rest = results.filter(function (result) { return !used.has(result); });
        if (rest.length) grouped.push(group(isMove ? "All other moves" : "All other abilities", rest));
        grouped.rrGrouped = true;
        return grouped;
    }

    function formatResult(result, label, query, escapeMarkup) {
        var text = $.fn.select2.defaults.formatResult(result, label, query, escapeMarkup);
        if (!result.rrSource) return text;
        var ko = result.rrKo;
        var damage = ko ? "<b" + (ko.sure ? " class='rr-sure-ko'" : "") + ">" + escapeHtml(ko.damage) + "</b> \u00b7 " : "";
        return text + "<span class='rr-source'>" + damage + escapeHtml(result.rrSource) + "</span>";
    }

    function addSuggestions(select) {
        var instance = $(select).data("select2");
        if (!instance || instance.opts.rrSuggestions) return;
        instance.opts.rrSuggestions = true;
        instance.opts.sortResults = function (results) { return groupResults(select, results); };
        instance.opts.formatResult = formatResult;
        instance.opts.dropdownCss = function () { return placeList(instance); };
    }

    // select2 asks for this each time it places the list: on opening, scrolling and searching. The list goes below its
    // box if it fits there, else on the side with more room, is never taller than that room, and stays inside the window.
    function placeList(instance) {
        var list = instance.dropdown;
        var box = instance.container[0].getBoundingClientRect();
        var below = window.innerHeight - box.bottom;
        var room = Math.max(box.top, below) - 80; // 80: the search field, the borders and the 16px main.css moves lists up
        list.find(".select2-results").css("max-height", Math.max(60, Math.min(600, room)) + "px");
        var height = list.outerHeight();
        var up = height > below && box.top > below;
        var left = Math.min(box.left, document.documentElement.clientWidth - list.outerWidth() - 20);
        var body = $(document.body);
        var origin = body.css("position") === "static" ? { left: 0, top: 0 } : body.offset();
        return {
            left: window.scrollX + Math.max(4, left) - origin.left,
            top: window.scrollY + (up ? box.top - height : box.bottom) - origin.top,
            bottom: "auto"
        };
    }

    // Runs just before a list opens.
    function prepareList(select) {
        addSuggestions(select);
        var instance = $(select).data("select2");
        if (!instance) return;
        openKos = null;
        instance.dropdown.css("min-width", Math.min(500, window.innerWidth - 24) + "px");
    }

    // Runs once a list is open.
    function finishList(select) {
        var instance = $(select).data("select2");
        // It opens scrolled to the current choice, which would hide the knock-outs.
        if (openKos && openKos.length) instance.results.scrollTop(0);
    }

    // The native ability list can't show tooltips or sources, so it becomes the same kind of picker as the moves.
    function upgradeAbilitySelects() {
        $(ABILITY_SELECTS).each(function () {
            if ($(this).data("select2")) return;
            $(this).select2({
                dropdownAutoWidth: true,
                // Code finds the select by its class, so the picker beside it must not copy that class.
                adaptContainerCssClass: function () { return null; },
                containerCssClass: "small-select rr-ability"
            });
        });
    }

    function syncAbilityLabels() {
        $(ABILITY_SELECTS).each(function () {
            var instance = $(this).data("select2");
            var option = this.options[this.selectedIndex];
            if (instance) instance.container.find(".select2-chosen").text(option ? option.text : "");
        });
    }

    // ---------- Weaknesses ----------
    var IMMUNITIES = {
        "Levitate": "Ground", "Earth Eater": "Ground", "Flash Fire": "Fire", "Well-Baked Body": "Fire",
        "Primordial Sea": "Fire", "Water Absorb": "Water", "Dry Skin": "Water", "Storm Drain": "Water",
        "Desolate Land": "Water", "Volt Absorb": "Electric", "Motor Drive": "Electric", "Lightning Rod": "Electric",
        "Sap Sipper": "Grass", "Mountaineer": "Rock"
    };
    var MULTIPLIERS = {
        "Thick Fat": { Fire: 0.5, Ice: 0.5 }, "Heatproof": { Fire: 0.5 }, "Purifying Salt": { Ghost: 0.5 },
        "Water Bubble": { Fire: 0.5 }, "Cash Splash": { Fire: 0.5 }, "Water Compaction": { Water: 0.5 },
        "Fluffy": { Fire: 2 }, "Dry Skin": { Fire: 1.25 }
    };
    var SUPER_EFFECTIVE = { "Solid Rock": 0.75, "Filter": 0.75, "Prism Armor": 0.75, "Primal Armor": 0.5 };

    function matchups(types, ability, item) {
        types = types.filter(function (type) { return type && type !== "???"; });
        if (!types.length) return [];
        var inverse = $("#inverse").prop("checked") || Boolean(settings.invertTypes);
        return Object.keys(typeChart).filter(function (type) {
            return type !== "???" && type !== "Stellar";
        }).map(function (type) {
            var value = types.reduce(function (total, target) {
                var one = typeChart[type][target];
                if (one === undefined) one = 1;
                if (inverse) one = one < 1 ? 2 : one > 1 ? 0.5 : 1;
                if (ability === "Delta Stream" && target === "Flying" && one > 1) one = 1;
                return total * one;
            }, 1);
            if (ability === "Wonder Guard" && value <= 1) value = 0;
            if (value > 1) value *= SUPER_EFFECTIVE[ability] || 1;
            value *= (MULTIPLIERS[ability] || {})[type] || 1;
            if (IMMUNITIES[ability] === type || (item === "Air Balloon" && type === "Ground")) value = 0;
            return { type: type, value: value };
        });
    }

    function multiplierLabel(value) {
        return { 0.25: "¼×", 0.5: "½×" }[value] || String(Math.round(value * 100) / 100) + "×";
    }

    function typeChip(type) {
        return "<span class='rr-type rr-type-" + key(type) + "'>" + escapeHtml(type) + "</span>";
    }

    // One row per multiplier, highest first. A tooltip and the panel show the same rows.
    function matchupRows(list) {
        var rows = new Map();
        list.forEach(function (entry) {
            if (entry.value === 1) return;
            if (!rows.has(entry.value)) rows.set(entry.value, []);
            rows.get(entry.value).push(entry.type);
        });
        return Array.from(rows).sort(function (a, b) { return b[0] - a[0]; }).map(function (row) {
            var kind = row[0] > 1 ? "weak" : row[0] ? "resist" : "immune";
            return "<div class='rr-row rr-" + kind + "'><b>" + multiplierLabel(row[0]) + "</b><span>" +
                row[1].map(function (type) { return typeChip(type); }).join("") + "</span></div>";
        }).join("");
    }

    // Types and ability of the Pokémon in a panel; an active Imposter has those of the one it faces, named in "copied".
    function defenderOf(panel) {
        var own = {
            types: [panel.find("select.type1").val(), panel.find("select.type2").val()],
            ability: panel.find("select.ability").val()
        };
        var active = own.ability === "Imposter" && panel.find(".abilityToggle:not([data-effect-index])").is(":checked");
        return active && copyOf(panel[0].id === "p1" ? $("#p2") : $("#p1")) || own;
    }

    function copyOf(panel) {
        var species = panelSpecies(panel);
        return species ? {
            types: [panel.find("select.type1").val(), panel.find("select.type2").val()],
            ability: panel.find("select.ability").val(), copied: species
        } : null;
    }

    function copyNote(copied) {
        return copied ? "<div class='rr-copy'>As " + escapeHtml(copied) + "</div>" : "";
    }

    function updateWeaknesses(panel) {
        var box = panel.find(".rr-weaknesses");
        if (!box.length) box = $("<div class='rr-weaknesses'></div>");
        // The Gen 5 UI places the rows of the top group by their position in it, so there the list goes after the group.
        var typeRow = panel.find("select.type1").parent();
        var anchor = document.documentElement.classList.contains("gen5ui") ? typeRow.closest(".info-group.top") : typeRow;
        if (box.prev()[0] !== anchor[0]) box.insertAfter(anchor);
        var species = panelSpecies(panel);
        var defender = defenderOf(panel);
        var rows = species ? matchupRows(matchups(defender.types, defender.ability, panel.find("select.item").val())) : "";
        if (rows) rows = copyNote(defender.copied) + rows;
        box.html(rows).prop("hidden", !rows);
    }

    // ---------- Move rows ----------
    // Colours each move and its type by the move's type, and ends the row with its damage. The damage is the results
    // bar's own text, so the two always agree. css/rr_helper.css shows this in the classic look; the Gen 5 UI has its own.
    function setTypeClass(element, type) {
        if (!element) return;
        var wanted = type ? "rr-type-" + key(type) : "";
        Array.from(element.classList).forEach(function (name) {
            if (name.indexOf("rr-type-") === 0 && name !== wanted) element.classList.remove(name);
        });
        if (wanted) element.classList.add(wanted);
    }

    function updateMoveRows() {
        [["p1", "L"], ["p2", "R"]].forEach(function (side) {
            for (var i = 1; i <= 4; i++) {
                var row = document.querySelector("#" + side[0] + " .move" + i);
                var result = document.getElementById("resultDamage" + side[1] + i);
                if (!row || !result) continue;
                var move = row.querySelector("select.move-selector").value;
                var none = !move || move === "(No Move)";
                var type = row.querySelector("select.move-type");
                setTypeClass(row.querySelector(".select2-container.move-selector .select2-choice"), none ? "" : type.value);
                setTypeClass(type, none ? "" : type.value);
                var cell = row.querySelector(".rr-move-dmg");
                if (!cell) {
                    cell = document.createElement("span");
                    cell.className = "rr-move-dmg";
                    row.appendChild(cell);
                }
                // "24.1 - 29% (8.2 - 10.1% healed)"
                var parts = none ? null : /^([^(]*?)\s*(?:\((.*)\))?$/.exec(result.textContent.trim());
                var html = parts && /\d/.test(parts[1]) ? "<b>" + escapeHtml(parts[1]) + "</b>" +
                    (parts[2] ? "<small>" + escapeHtml(parts[2]) + "</small>" : "") : "";
                if (cell.innerHTML !== html) cell.innerHTML = html;
                cell.classList.toggle("rr-zero", Boolean(parts) && /^0( - 0)?%$/.test(parts[1]));
            }
        });
    }

    var resultsBar = document.querySelector(".move-result-group");
    if (resultsBar) {
        new MutationObserver(updateMoveRows).observe(resultsBar, { childList: true, characterData: true, subtree: true });
    }

    function damageTip(cell) {
        var row = cell.closest(".move1, .move2, .move3, .move4");
        var results = window.damageResults && window.damageResults[cell.closest("#p1") ? 0 : 1];
        var result = results && results[/\bmove([1-4])\b/.exec(row.className)[1] - 1];
        try {
            return escapeHtml(result.kochance().text || "");
        } catch (error) {
            return ""; // the move does no damage
        }
    }

    // The Gen 5 UI can be switched on and off without a reload.
    var gen5 = document.documentElement.classList.contains("gen5ui");
    new MutationObserver(function () {
        var now = document.documentElement.classList.contains("gen5ui");
        if (now === gen5) return;
        gen5 = now;
        scheduleUpdate();
    }).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

    var fieldLabels = $("<div id='rr-weather-label' class='rr-field-label'></div><div id='rr-terrain-label' class='rr-field-label'></div>")
        .appendTo(document.body);

    // The page background follows these (css/rr_helper.css).
    function updateField() {
        var weather = document.querySelector("input[name='weather']:checked");
        var terrain = document.querySelector("input[name='terrain']:checked");
        var gravity = document.getElementById("gravity");
        var state = {
            weather: weather && weather.value ? weather.id : null,
            terrain: terrain ? terrain.id : null,
            gravity: gravity && gravity.checked ? "" : null
        };
        Object.keys(state).forEach(function (name) {
            var attribute = "data-rr-" + name;
            if (state[name] === null) document.documentElement.removeAttribute(attribute);
            else if (document.documentElement.getAttribute(attribute) !== state[name]) {
                document.documentElement.setAttribute(attribute, state[name]);
            }
        });
        [state.weather && weather.value, state.terrain && terrain.value + " Terrain"].forEach(function (text, i) {
            if (fieldLabels[i].textContent !== (text || "")) fieldLabels[i].textContent = text || "";
        });
    }

    var updateTimer;
    function scheduleUpdate() {
        clearTimeout(updateTimer);
        updateTimer = setTimeout(function () {
            upgradeAbilitySelects();
            syncAbilityLabels();
            updateWeaknesses($("#p1"));
            updateWeaknesses($("#p2"));
            updateMoveRows();
            updateField();
        }, 30);
    }

    // ---------- Tooltips ----------
    // Major bosses in story order; a place's stage says how many of them come before it.
    var BOSSES = ["Brock", "Archer (1st battle)", "Misty", "Lt. Surge", "Erika", "Giovanni (1st battle)",
        "Archer (2nd battle)", "Giovanni (2nd battle)", "Sabrina", "Koga", "May", "Blaine", "Archer (3rd battle)",
        "Giovanni (3rd battle)", "Clair", "Brendan", "the Elite Four"];

    function placeRows(places) {
        return (places || []).map(function (place) {
            return "<div class='rr-tip-place'>" + escapeHtml(place[0] + ({ shop: " (shop)", hidden: " (hidden item)" }[place[2]] || "")) +
                "<span>" + escapeHtml(place[1] ? "after " + BOSSES[place[1] - 1] : "from the start") + "</span></div>";
        }).join("");
    }

    function whereToGet(name) {
        var html = "";
        var tm = tmByMove.get(key(name));
        if (tm !== undefined) {
            var owned = ownsTm(tm);
            html += "<div class='rr-tip-where'><b>" + tmLabel(tm) + "</b>" + (owned === null ? "" : owned ?
                "<span class='rr-owned'>\u2713 You have it</span>" : "<span class='rr-missing'>Not in your bag</span>") + "</div>" +
                (placeRows(dex.places.tm[tm]) || "<div class='rr-tip-place'>The dex lists no location.</div>");
        }
        var tutor = tutorByMove.get(key(name));
        if (tutor !== undefined) {
            html += "<div class='rr-tip-where'><b>Move tutor</b></div>" + placeRows(dex.places.tutor[tutor]);
        }
        return html;
    }

    function moveTip(name) {
        if (!name || name === "(No Move)") return "";
        var move = findMove(name);
        var calcMove = moves[name];
        if (!move && !calcMove) return "";
        var type = calcMove && calcMove.type || move && move[2];
        var facts = [];
        if (move) {
            facts.push(CATEGORIES[move[8]]);
            if (move[8] !== 2) facts.push("Power " + (move[3] > 1 ? move[3] : "varies"));
            facts.push(move[4] ? "Accuracy " + move[4] + "%" : "Never misses", "PP " + move[5]);
            if (move[6]) facts.push("Priority " + (move[6] > 0 ? "+" : "") + move[6]);
            if (move[7] > 0 && move[7] < 100) facts.push("Effect chance " + move[7] + "%");
        } else {
            facts.push(calcMove.category || "Status");
            if (calcMove.bp) facts.push("Power " + calcMove.bp);
        }
        return "<div class='rr-tip-title'>" + escapeHtml(name) + (type ? typeChip(type) : "") + "</div>" +
            "<div class='rr-tip-facts'>" + escapeHtml(facts.filter(Boolean).join(" · ")) + "</div>" +
            "<div>" + escapeHtml(move ? move[1] : "This move isn't in the Radical Red dex.") + "</div>" + whereToGet(name);
    }

    function abilityTip(name) {
        if (!name) return "";
        var ability = abilitiesByName.get(key(name));
        return "<div class='rr-tip-title'>" + escapeHtml(name) + "</div><div>" +
            escapeHtml(ability ? ability[1] : "This ability isn't in the Radical Red dex.") + "</div>";
    }

    function itemTip(name) {
        if (!name) return "";
        return "<div class='rr-tip-title'>" + escapeHtml(name) + "</div><div>" +
            escapeHtml(itemsByName.get(key(name)) || "This item isn't in the Radical Red dex.") + "</div>";
    }

    function findOpponent(setId) {
        var name = speciesOfSet(setId);
        var set = setdex[name] && setdex[name][setId.slice(name.length + 2, -1)];
        var mon = pokedex[name];
        return set && mon ? { name: name, set: set, mon: mon } : null;
    }

    // The types line under each Pokémon in the opponent's team preview. Its matchups are in the hover tooltip.
    function cardTypes(setId) {
        var opponent = findOpponent(setId);
        if (!opponent) return "";
        return "<div class='rr-card-types'>" + opponent.mon.types.filter(Boolean).map(function (type) {
            return typeChip(type);
        }).join("") + "</div>";
    }

    var ABILITY_WEATHER = {
        "Drought": "Sun", "Orichalcum Pulse": "Sun", "Drizzle": "Rain", "Sand Stream": "Sand", "Snow Warning": "Snow",
        "Desolate Land": "Harsh Sunshine", "Primordial Sea": "Heavy Rain", "Delta Stream": "Strong Winds"
    };
    var ABILITY_TERRAIN = {
        "Electric Surge": "Electric", "Hadron Engine": "Electric", "Grassy Surge": "Grassy", "Misty Surge": "Misty",
        "Psychic Surge": "Psychic"
    };

    // The field once a Pokémon with this ability replaces the opponent (detectAutoWeather in shared_controls.js).
    function fieldAgainst(ability) {
        var field = createField();
        if (ABILITY_WEATHER[ability]) field.weather = ABILITY_WEATHER[ability];
        if (ABILITY_TERRAIN[ability]) field.terrain = ABILITY_TERRAIN[ability];
        else if (field.terrain && field.terrain === lastAutoTerrain[1]) { // the opponent's now, so it leaves with them
            var next = lastAutoTerrain[0] || lastManualTerrain;
            field.terrain = next === "No terrain" ? "" : next;
        }
        return field;
    }

    // Damage between your Pokémon and one of the opponent's: [your four results, their four results], or null.
    function damageAgainst(setId) {
        if (!damageResults) return null;
        var opponent = findOpponent(setId);
        if (setId === $("#p2 input.set-selector").val()) return damageResults;
        var foe = createPokemon(setId);
        if (!settings.hasEvs) { // the panel then leaves out the trainer's EVs, but createPokemon doesn't
            var health = foe.curHP() / foe.maxHP();
            Object.keys(foe.evs).forEach(function (stat) { foe.evs[stat] = 0; });
            foe = foe.clone(); // works out the stats again
            foe.originalCurHP = Math.max(1, Math.round(foe.maxHP() * health));
        }
        // Some trainers' abilities are misspelled; the opponent's panel then uses the species' own.
        var listed = Array.from($("#p2 select.ability")[0].options).some(function (option) { return option.value === foe.ability; });
        if (!listed && opponent.mon.abilities) foe.ability = opponent.mon.abilities[0] || foe.ability;
        var field = fieldAgainst(foe.ability);
        // The rest is what the opponent's panel would start with: its "ability active" box stays as it is, an ability like
        // Protosynthesis is on when its item or field is (autosetQP), and so is an orb's status.
        foe.abilityOn = foe.ability === "Imposter" || foe.ability !== "Electromorphosis" && $("#p2 .abilityToggle:not([data-effect-index])").is(":checked");
        if (foe.ability === "Protosynthesis" && (foe.item === "Booster Energy" || field.weather === "Sun") ||
            foe.ability === "Quark Drive" && (foe.item === "Booster Energy" || field.terrain === "Electric")) {
            foe.boostedStat = "auto";
        }
        if (foe.item === "Toxic Orb") foe.status = "tox";
        else if (foe.item === "Flame Orb" && foe.ability !== "Water Veil") foe.status = "brn";
        // The number of hits is read from a panel, so this stands in for theirs.
        var panel = $("<div id='p2'><input class='ability'><input class='item'></div>");
        panel.find(".ability").val(foe.ability);
        panel.find(".item").val(foe.item);
        foe.moves = [0, 1, 2, 3].map(function (i) {
            var name = normalizeMoveNameForCalc(opponent.set.moves[i]);
            // Its type follows from the IVs, whatever the trainer data says.
            if (/^Hidden Power ./.test(name)) name = "Hidden Power " + calc.Stats.getHiddenPower(GENERATION, foe.ivs, true).type;
            // Population Bomb starts at one hit there, as each further hit can miss.
            var data = moves[name];
            return buildMove(panel, name, foe, data.multiaccuracy && Array.isArray(data.multihit) ? data.multihit[0] : 0);
        });
        var mine = createPokemon($("#p1"));
        applyActiveImposterTransforms(mine, foe);
        var theirField = field.clone().swap();
        var target = getDefensiveMoveTypeOverridePokemon(mine, $("#p1"));
        return [
            mine.moves.map(function (move) { return calc.calculate(settings.damageGen, mine, foe, move, field); }),
            foe.moves.map(function (move) { return calc.calculate(settings.damageGen, foe, target, move, theirField); })
        ];
    }

    function damageColumn(title, results) {
        var rows = results.map(function (result) {
            var name = result.move.originalName || result.move.name;
            if (name === "(No Move)") return "";
            var most = getMaximumResultDamage(result);
            var hp = result.defender.curHP();
            var least = minimumDamage(result, most);
            var ko = !most ? "" : least >= hp ? " class='rr-ko'" : most >= hp ? " class='rr-maybe-ko'" : "";
            return "<span>" + escapeHtml(name) + "</span><b" + ko + ">" +
                (most ? escapeHtml(result.moveDesc("%").replace(/\s*\(.*/, "")) : "\u2013") + "</b>";
        }).join("");
        return "<div><div class='rr-tip-side'>" + escapeHtml(title) + "</div><div class='rr-tip-moves'>" + rows + "</div></div>";
    }

    function damagePreview(setId, name) {
        try {
            var results = damageAgainst(setId);
            if (!results) return "";
            return "<div class='rr-tip-duel'>" + damageColumn(results[0][0].attacker.name, results[0]) +
                damageColumn(name, results[1]) + "</div>";
        } catch (error) {
            console.warn("Could not work out the damage for the tooltip", error);
            return "";
        }
    }

    function opponentTip(setId) {
        var opponent = findOpponent(setId);
        if (!opponent) return "";
        var name = opponent.name, set = opponent.set, mon = opponent.mon;
        var defender = set.ability === "Imposter" && copyOf($("#p1")) || { types: mon.types, ability: set.ability };
        return "<div class='rr-tip-title'>" + escapeHtml(name) + defender.types.filter(Boolean).map(function (type) { return typeChip(type); }).join("") + "</div>" +
            "<div class='rr-tip-facts'>" + escapeHtml([set.ability, set.item].filter(Boolean).join(" · ")) + "</div>" +
            copyNote(defender.copied) + matchupRows(matchups(defender.types, defender.ability, set.item)) + damagePreview(setId, name);
    }

    // Returns {element, html} for whatever the pointer is on, or null.
    function tipFor(target) {
        var element = target.closest(".select2-results li.select2-result-selectable");
        if (element) {
            var data = $(element).data("select2-data");
            var owner = data && data.element && $(data.element).closest("select");
            if (!owner || !owner.length) return null;
            if (owner.is(".move-selector, " + BOX_MOVE)) return { element: element, html: moveTip(data.id) };
            return owner.is(".ability") ? { element: element, html: abilityTip(data.id) } : null;
        }
        element = target.closest(".select2-container");
        if (element && $(element).closest("#p1, #p2").length) {
            var select = $(element).next("select");
            if (select.is(".move-selector")) return { element: element, html: moveTip(select.val()) };
            return select.is(".ability") ? { element: element, html: abilityTip(select.val()) } : null;
        }
        element = target.closest("#p1 select.item, #p2 select.item");
        if (element) return { element: element, html: itemTip(element.value) };
        element = target.closest(".rr-move-dmg");
        if (element) return { element: element, html: damageTip(element) };
        element = target.closest(".g5-itembtn"); // the Gen 5 UI's stand-in for the item list
        if (element) {
            element.removeAttribute("title"); // or the browser shows the bare name on top; aria-label still has it
            return { element: element, html: itemTip($(element).closest("#p1, #p2").find("select.item").val()) };
        }
        element = target.closest(".opposing .trainer-pok-item");
        if (element) {
            var holder = findOpponent($(element).siblings(".trainer-pok.right-side").attr("data-id") || "");
            return holder ? { element: element, html: itemTip(holder.set.item) } : null;
        }
        element = target.closest("label[for^='resultMove']");
        if (element) return { element: element, html: moveTip($(element).text().trim()) };
        element = target.closest(".trainer-pok.right-side");
        if (element) return { element: element, html: opponentTip(element.getAttribute("data-id") || "") };
        return null;
    }

    var tip = $("<div id='rr-tip' role='tooltip'></div>").appendTo(document.body);
    var tipElement = null;

    function hideTip() {
        tipElement = null;
        tip.hide();
    }

    function showTip(found) {
        tipElement = found.element;
        tip.html(found.html).css({ left: 0, top: 0 }).show();
        var rect = found.element.getBoundingClientRect();
        var width = tip.outerWidth();
        var height = tip.outerHeight();
        var left, top;
        if (found.element.tagName === "LI") {
            // Beside the open list, so the tooltip doesn't cover the next choices.
            left = rect.right + 14 + width <= window.innerWidth ? rect.right + 14 : rect.left - width - 14;
            top = rect.top;
        } else {
            left = rect.left;
            top = rect.top - height - 8;
            if (top < 8) top = rect.bottom + 8;
        }
        tip.css({
            left: Math.max(8, Math.min(left, window.innerWidth - width - 8)),
            top: Math.max(8, Math.min(top, window.innerHeight - height - 8))
        });
    }

    document.addEventListener("mouseover", function (event) {
        var found = event.target.closest ? tipFor(event.target) : null;
        if (!found || !found.html) hideTip();
        else if (found.element !== tipElement) showTip(found);
    });
    document.addEventListener("scroll", hideTip, true);
    document.addEventListener("mousedown", hideTip, true);

    // ---------- Missing pictures ----------
    // The calculator asks for some pictures by a name their file doesn't have. When one fails to load, this tries the
    // file's real name, then the dex's own picture (img/rr/, made by rr_helper/build_sprites.js).
    var BATTLE_SPRITES = {
        aegislashboth: "aegislash", alcremiemega: "alcremie-gmax", basculinbluestriped: "basculin-bluestriped",
        chienpao: "chienpao", dudunsparcethreesegment: "dudunsparce-threesegment", duraludonmega: "duraludon-gmax",
        flabebe: "flabebe", greninjabond: "greninja", hakamoo: "hakamoo", necrozmadawnwings: "necrozma-dawnwings",
        necrozmaduskmane: "necrozma-duskmane", ogerponcornerstonetera: "ogerpon-cornerstonetera",
        ogerponhearthflametera: "ogerpon-hearthflametera", ogerpontealtera: "ogerpon-tealtera",
        ogerponwellspringtera: "ogerpon-wellspringtera", sizzlipedesevii: "sizzlipedie-sevii",
        toxtricitylowkey: "toxtricity-lowkey", toxtricitymega: "toxtricity-gmax", typenull: "typenull",
        zebstrikasevii: "zebrastrika-sevii", zygarde10: "zygarde-10"
    };
    var ICONS = {
        aegislashboth: "aegislash", alcremiemega: "alcremie-gmax", duraludonmega: "duraludon-gmax",
        greninjabond: "greninja", jellicentf: "jellicent", mimikyubusted: "mimikyu", mimikyubustedtotem: "mimikyu",
        sizzlipedesevii: "sizzlipedie-sevii", zebstrikasevii: "zebrastrika-sevii"
    };
    var ITEMS = {
        aerodactlite: "aerodactylite", blastoisnite: "blastoisinite", charzarditex: "charizardite_x",
        charzarditey: "charizardite_y", houndoomnite: "houndoominite", kangaskanite: "kangaskhanite"
    };

    function pictureFor(src) {
        var match = /\/img\/(front|back|pokesprite|items)\/([^\/?#]+)\.(?:gif|png)$/.exec(src);
        if (!match) return "";
        var name = match[2];
        try {
            name = decodeURIComponent(name);
        } catch (error) { /* "zygarde-10%" */ }
        name = key(name);
        var folder = match[1];
        var known = (folder === "items" ? ITEMS : folder === "pokesprite" ? ICONS : BATTLE_SPRITES)[name];
        if (known) return "./img/" + folder + "/" + known + (/^(front|back)$/.test(folder) ? ".gif" : ".png");
        return "./img/rr/" + (folder === "pokesprite" ? "front" : folder) + "/" + name + ".png";
    }

    function replacePicture(img) {
        var src = img.getAttribute("src") || "";
        var next = pictureFor(src);
        if (!next || next === src || img.getAttribute("data-rr-tried") === src) return false;
        img.setAttribute("data-rr-tried", next);
        img.setAttribute("src", next);
        return true;
    }

    document.addEventListener("error", function (event) {
        var img = event.target;
        // The Gen 5 UI's own handler would swap the picture for the item's initials.
        if (img && img.tagName === "IMG" && replacePicture(img)) event.stopPropagation();
    }, true);
    Array.from(document.images).forEach(function (img) {
        if (img.complete && !img.naturalWidth) replacePicture(img);
    });

    // ---------- Box search by move ----------
    // A second search under the box's own: pick a move and the Pokémon that know or can learn it are highlighted, as the
    // box's search does. With both filled in, only those that match both stay highlighted.
    var BOX_MOVE = "#rr-box-move";
    var BOX_SOURCES_KEY = "rrBoxMoveSources";
    // The kinds of moves with a checkbox, by their name in learnableMoves; the choice is kept across reloads.
    var boxSources = { Egg: false, Tutor: true };
    try {
        Object.assign(boxSources, JSON.parse(localStorage.getItem(BOX_SOURCES_KEY)));
    } catch (error) {
        console.warn("Could not read the box search's settings.", error);
    }

    function addBoxMoveSearch() {
        var names = new Map();
        Object.keys(moves).forEach(function (name) { if (name !== "(No Move)") names.set(key(name), name); });
        Object.keys(dex.species).forEach(function (id) { // some learnable moves are unknown to the calculator
            var mon = dex.species[id];
            mon.l.map(function (entry) { return entry[0]; }).concat(mon.e).forEach(addDexMove);
        });
        Object.values(dex.tmMoves).concat(Object.values(dex.tutorMoves)).forEach(addDexMove);
        function addDexMove(id) {
            var name = dex.moves[id] && dex.moves[id][0];
            if (name && !names.has(key(name))) names.set(key(name), name);
        }
        var options = Array.from(names.values()).sort(function (a, b) { return a.localeCompare(b); }).map(function (name) {
            return "<option>" + escapeHtml(name) + "</option>";
        }).join("");
        var checkboxes = Object.keys(boxSources).map(function (source) {
            return "<label><input type='checkbox' value='" + source + "'" + (boxSources[source] ? " checked" : "") +
                "> Include " + source.toLowerCase() + " moves</label>";
        }).join("");
        $("<div id='rr-box-search'><select id='rr-box-move' aria-label='Search your box by move'><option></option>" + options +
            "</select><div id='rr-box-sources'>" + checkboxes + "</div><span id='rr-box-count' role='status'></span></div>").insertAfter("#search-row");
        $(BOX_MOVE).select2({
            placeholder: "Who can learn this move?",
            allowClear: true,
            dropdownCss: function () { return placeList($(BOX_MOVE).data("select2")); },
            matcher: function (term, text) { return (" " + text.toUpperCase()).indexOf(" " + term.toUpperCase()) >= 0; }
        });
    }

    // A move the Pokémon already knows always counts; one it could learn, if any way to learn it isn't unticked.
    function knowsOrLearns(setId, move) {
        var species = speciesOfSet(setId);
        var set = (setdex[species] || {})["My Box"];
        return (set && set.moves || []).concat(learnableMoves(species).filter(function (entry) {
            return entry.source.split(", ").some(function (source) { return boxSources[source] !== false; });
        }).map(function (entry) { return entry.name; }))
            .some(function (name) { return key(name) === move; });
    }

    // Runs after filter_box (player_box.js), which highlights what the box's own search matches.
    function highlightLearners() {
        var move = key($(BOX_MOVE).val());
        $("#rr-box-count").empty();
        if (!move) return;
        var count = 0;
        var search = $("#search-box").val().trim().toLowerCase();
        var searching = search.length > 1 || getBoxStatSearchThreshold(search) != null;
        $(".player-poks .box-sort-card, .player-megas .box-sort-card").each(function () {
            var icon = $(this).find(".trainer-pok.left-side");
            var match = (!searching || icon.hasClass("active")) && knowsOrLearns(this.getAttribute("data-set-id"), move);
            icon.toggleClass("active", match);
            if (match && this.style.display !== "none") count++;
        });
        $("#rr-box-count").text(count + (searching ? " match both" : " can learn it"));
    }

    if ($("#search-row").length) {
        addBoxMoveSearch();
        var filterBox = window.filter_box;
        window.filter_box = function () {
            filterBox.apply(this, arguments);
            highlightLearners();
        };
        $(document)
            .on("change", BOX_MOVE, function () { window.filter_box(); })
            .on("change", "#rr-box-sources input", function () {
                boxSources[this.value] = this.checked;
                try {
                    localStorage.setItem(BOX_SOURCES_KEY, JSON.stringify(boxSources));
                } catch (error) {
                    console.warn("Could not store the box search's settings.", error);
                }
                window.filter_box();
            })
            // Typing in the box's search calls the original function directly.
            .on("input", "#search-box", function () { setTimeout(highlightLearners, 0); });
        window.filter_box();
    }

    // ---------- Wiring ----------
    $("<link rel='stylesheet' href='./css/rr_helper.css?rr-helper56'>").appendTo(document.head);
    $(document)
        .on("select2-opening", MOVE_SELECTS + ", " + ABILITY_SELECTS, function () { prepareList(this); })
        .on("select2-open", MOVE_SELECTS + ", " + ABILITY_SELECTS, function () { finishList(this); })
        .on("select2-close", hideTip)
        // As a native ability list did through its own change event.
        .on("select2-selected", ABILITY_SELECTS, function () {
            if (typeof refresh_next_in === "function") refresh_next_in();
        })
        .on("change keyup recalc", "#p1, #p2, .gen, #inverse", scheduleUpdate)
        // Anything clicked or changed can set the field: its buttons, an ability, a trainer's starting weather.
        .on("change click", function () { setTimeout(updateField, 0); });
    $(scheduleUpdate);

    window.rrHelper = {
        setSaveInfo: setSaveInfo,
        learnableMoves: learnableMoves,
        possibleAbilities: possibleAbilities,
        matchups: matchups,
        possibleKos: possibleKos,
        damageAgainst: damageAgainst,
        pictureFor: pictureFor,
        cardTypes: cardTypes
    };
})();
