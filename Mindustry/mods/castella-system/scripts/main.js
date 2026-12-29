let fiduiTeam = Team.get(5);

const mistoGen = extend(PlanetGenerator, {
    // 1. Colors Misto's 3D globe (grey outer shell with latitude-banded crystal cracks)
    getColor(position) {
        let crack = Simplex.noise3d(42, 4, 0.55, 1.8, position.x, position.y, position.z);
        if (crack > 0.44) {
            return Color.valueOf("5c6068");
        }
        if (position.y > 0.22) {
            return crack > 0.34 ? Color.valueOf("ff4d4d") : Color.valueOf("ffcf40");
        } else if (position.y < -0.22) {
            return crack > 0.34 ? Color.valueOf("3a86ff") : Color.valueOf("2ec4b6");
        } else {
            return crack > 0.34 ? Color.valueOf("cbd2d9") : Color.valueOf("f5f7fa");
        }
    },

    getHeight(position) {
        let crack = Simplex.noise3d(42, 4, 0.55, 1.8, position.x, position.y, position.z);
        return crack > 0.44 ? 0.6 : 0.15;
    },

    // 2. Generates the base floor & 1x1 rocky walls for surface sectors
    genTile(position, tile) {
        const floor = Vars.content.block("castella-star-system-geodic-stone-floor") || Blocks.slate;
        const wall = Vars.content.block("castella-star-system-geodic-stone-wall") || Blocks.slateWall;

        let n = Simplex.noise3d(19, 4, 0.55, 1.35, position.x * 2.5, position.y * 2.5, position.z * 2.5);

        tile.floor = floor;
        tile.block = n > 0.66 ? wall : Blocks.air;
    },

    // 3. Populates large 2x2 walls, 3x3 vents, 1x1 boulders, Geodinium ores, and cores
    generate() {
        const floor = Vars.content.block("castella-star-system-geodic-stone-floor") || Blocks.slate;
        const wall = Vars.content.block("castella-star-system-geodic-stone-wall") || Blocks.slateWall;
        const largeWall = Vars.content.block("castella-star-system-large-geodic-wall");
        const vent = Vars.content.block("castella-star-system-geodic-vent");
        const boulder = Vars.content.block("castella-star-system-geodic-boulder");
        const geodiniumOre = Vars.content.block("castella-star-system-ore-geodic-stone") || Blocks.oreCopper;
        const shatterCore = Vars.content.block("castella-star-system-core-shatter") || Blocks.coreShard;
        const enemyTeam = fiduiTeam;

        let coreX = Math.floor(this.width / 2);
        let coreY = Math.floor(this.height / 2);
        let spawnX = Math.floor(this.width * 0.8);
        let spawnY = Math.floor(this.height * 0.8);

        // Clear landing zone around player core and enemy base/spawn
        this.pass((x, y) => {
            if (Mathf.within(x, y, coreX, coreY, 12) || Mathf.within(x, y, spawnX, spawnY, 12)) {
                this.floor = floor;
                this.block = Blocks.air;
            }
        });

        // Scatter 3x3 Geodic Vents on open ground
        if (vent) {
            this.pass((x, y) => {
                if (this.block === Blocks.air && Mathf.chance(0.0018) && !Mathf.within(x, y, coreX, coreY, 16)) {
                    let clear = true;
                    for (let dx = -1; dx <= 1; dx++) {
                        for (let dy = -1; dy <= 1; dy++) {
                            let t = this.tiles.get(x + dx, y + dy);
                            if (!t || t.block() !== Blocks.air || t.floor() === vent) {
                                clear = false;
                            }
                        }
                    }
                    if (clear) {
                        for (let dx = -1; dx <= 1; dx++) {
                            for (let dy = -1; dy <= 1; dy++) {
                                this.tiles.get(x + dx, y + dy).setFloor(vent);
                            }
                        }
                    }
                }
            });
        }

        // Scatter 2x2 Large Geodic Walls near existing rock walls
        if (largeWall) {
            this.pass((x, y) => {
                if (this.block === wall && Mathf.chance(0.06) && !Mathf.within(x, y, coreX, coreY, 15)) {
                    let canPlace = true;
                    for (let dx = 0; dx <= 1; dx++) {
                        for (let dy = 0; dy <= 1; dy++) {
                            let t = this.tiles.get(x + dx, y + dy);
                            if (!t || (t.block() !== Blocks.air && t.block() !== wall)) {
                                canPlace = false;
                            }
                        }
                    }
                    if (canPlace) {
                        this.tiles.get(x, y).setBlock(largeWall);
                    }
                }
            });
        }

        // Scatter 1x1 Geodic Boulders across open floors
        if (boulder) {
            this.pass((x, y) => {
                if (this.block === Blocks.air && this.floor === floor && Mathf.chance(0.025) && !Mathf.within(x, y, coreX, coreY, 12)) {
                    this.block = boulder;
                }
            });
        }

        // Generate Geodinium ore deposits
        this.ores(Seq.with(geodiniumOre));

        // Place player's Core: Shatter
        Schematics.placeLaunchLoadout(coreX, coreY);

        // If Attack sector (e.g., Mission 3), place a Fidui enemy core; otherwise place wave spawn
        let isAttack = this.sector && this.sector.preset && this.sector.preset.attackMode;
        if (isAttack) {
            this.tiles.getn(spawnX, spawnY).setBlock(shatterCore, enemyTeam);
        } else {
            this.tiles.getn(spawnX, spawnY).setOverlay(Blocks.spawn);
            this.tiles.getn(spawnX, spawnY).setBlock(Blocks.air);
        }

        this.trimDark();
        this.state.rules.waveTeam = enemyTeam;
        this.state.rules.waves = true;
        this.state.rules.waveTimer = true;
    }
});

Events.on(ClientLoadEvent, () => {
    // 1. Configure the Fidui enemy faction with a green palette
    fiduiTeam.name = "Fidui";
    fiduiTeam.color.set(Color.valueOf("2d936c"));
    fiduiTeam.palette[0].set(Color.valueOf("74c69d"));
    fiduiTeam.palette[1].set(Color.valueOf("2d936c"));
    fiduiTeam.palette[2].set(Color.valueOf("1b4332"));
    fiduiTeam.hasPalette = true;

    // Register sprites/teams/team-Fidui.png as Fidui's UI icon & inline text emoji
    const region = Core.atlas.find("castella-star-system-team-Fidui");
    if (region && region.found()) {
        Icon.icons.put("Fidui", new TextureRegionDrawable(region));

        const code = 0xF8A0;
        const glyph = new Packages.arc.graphics.g2d.Font.Glyph();
        glyph.id = code;
        glyph.srcX = 0;
        glyph.srcY = 0;
        glyph.width = 32;
        glyph.height = 32;
        glyph.u = region.u;
        glyph.v = region.v2;
        glyph.u2 = region.u2;
        glyph.v2 = region.v;
        glyph.xoffset = 0;
        glyph.yoffset = -24;
        glyph.xadvance = 34;
        glyph.page = 0;

        Fonts.def.getData().setGlyph(code, glyph);
        Fonts.outline.getData().setGlyph(code, glyph);
        fiduiTeam.emoji = String.fromCharCode(code);
    }

    // 2. Assign Misto's generator & default Fidui wave rules
    const misto = Vars.content.planet("castella-star-system-misto");
    if (misto) {
        misto.generator = mistoGen;
        misto.ruleSetter = r => {
            r.waveTeam = fiduiTeam;
            r.waves = true;
            r.waveTimer = true;

            // Ground-only temporary early-game waves (Dagger only)
            const daggerGroup = new SpawnGroup(UnitTypes.dagger);
            daggerGroup.begin = 0;
            daggerGroup.spacing = 1;
            daggerGroup.unitScaling = 2;

            r.spawns = Seq.with(daggerGroup);
        };
    }

    // 3. Build Misto's Tech Tree rooted on Core: Shatter
    const shatter = Vars.content.block("castella-star-system-core-shatter");
    const geodinium = Vars.content.item("castella-star-system-geodic-stone");
    const drill = Vars.content.block("castella-star-system-geodic-drill");
    const duct = Vars.content.block("castella-star-system-geodic-duct");
    const router = Vars.content.block("castella-star-system-geodic-duct-router");
    const bridge = Vars.content.block("castella-star-system-geodic-duct-bridge");
    const container = Vars.content.block("castella-star-system-geodic-container");
    const unloader = Vars.content.block("castella-star-system-geodic-unloader");
    const pebble = Vars.content.block("castella-star-system-shard-turret");
    const mortar = Vars.content.block("castella-star-system-geodic-mortar");
    const wall = Vars.content.block("castella-star-system-geodic-wall");
    const wallLarge = Vars.content.block("castella-star-system-geodic-wall-large");
    const tankProd = Vars.content.block("castella-star-system-tank-producer");
    const m1 = Vars.content.sector("castella-star-system-mission-1");
    const m2 = Vars.content.sector("castella-star-system-mission-2");
    const m3 = Vars.content.sector("castella-star-system-mission-3");

    if (misto && shatter) {
        misto.techTree = TechTree.nodeRoot("castella-star-system-misto", shatter, () => {
            if (geodinium) TechTree.node(geodinium);

            if (drill) {
                TechTree.node(drill, () => {
                    if (duct) {
                        TechTree.node(duct, () => {
                            if (router) {
                                TechTree.node(router, () => {
                                    if (bridge) TechTree.node(bridge);
                                });
                            }
                        });
                    }
                    if (container) {
                        TechTree.node(container, () => {
                            if (unloader) TechTree.node(unloader);
                        });
                    }
                });
            }

            if (pebble) {
                TechTree.node(pebble, () => {
                    if (mortar) TechTree.node(mortar);
                    if (wall) {
                        TechTree.node(wall, () => {
                            if (wallLarge) TechTree.node(wallLarge);
                        });
                    }
                });
            }
            if (tankProd) {
                TechTree.node(tankProd, () => {
                    TechTree.node(UnitTypes.dagger);
                });
            }
            if (m1) {
                TechTree.node(m1, () => {
                    if (m2) {
                        TechTree.node(m2, () => {
                            if (m3) TechTree.node(m3);
                        });
                    }
                });
            }
        });
    }
});