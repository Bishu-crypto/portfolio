"""
Project registry — single source of truth for all portfolio projects.
Each entry maps to a project card on the home page and a detail page at
/project/<id>.  The 'repo' field links to a GitHub repo (or None if the
project lives only locally / hasn't been pushed yet). The optional 'path'
field scopes README/content fetching to a subfolder within that repo.

Categories:
  "drone"  → Featured in the Aerial Systems section
  "other"  → Shown in the Other Work grid (none in this build)
Status:
  "complete"     → Full card with AI-generated image
  "in-progress"  → Placeholder card (solid color block + title, no image gen)
"""

PROJECTS = [
    # ------------------------------------------------------------------
    # 1. Heavy-Lift Hexacopter — airframe & design analysis
    # ------------------------------------------------------------------
    {
        "id": "heavy-lift-hexacopter",
        "title": "Heavy-Lift Hexacopter",
        "category": "drone",
        "status": "complete",
        "featured": True,
        "repo": "quadcopter-autonomy",
        "path": "projects/heavy-lift-uav",
        "short_description": (
            "End-to-end airframe engineering for a battery-electric hexacopter "
            "designed to carry a 10 kg payload over a 60 km round-trip range. "
            "Covers geometry sizing, iterative mass-budget convergence, Blade "
            "Element Momentum (BEM) rotor aerodynamics, FEA structural analysis "
            "under asymmetric motor-out recovery loads, 3D parametric CAD "
            "(FreeCAD), KiCad electrical schematics, and a three-tier battery "
            "sourcing study anchored on the Leolus Energy Nexfly (350 Wh/kg) "
            "semi-solid-state cell."
        ),
        "tech_stack": [
            "Python", "FreeCAD", "KiCad", "BEM Simulation",
            "FEA", "CAD/CAM", "Propulsion Sizing",
        ],
        "card_image": "images/projects/heavy-lift-hexacopter-card.png",
        "banner_image": "images/projects/heavy-lift-hexacopter-banner.png",
    },
    # ------------------------------------------------------------------
    # 2. PX4 SITL + ROS 2 Autonomy Stack — software & flight stack
    # ------------------------------------------------------------------
    {
        "id": "px4-sitl-autonomy",
        "title": "PX4 SITL + ROS 2 Autonomy Stack",
        "category": "drone",
        "status": "complete",
        "featured": True,
        "repo": "quadcopter-autonomy",
        "path": None,  # repo-root README covers this project
        "short_description": (
            "Full autonomous flight stack built on PX4 SITL and ROS 2 Humble. "
            "Integrates uXRCE-DDS for real-time PX4 ↔ ROS 2 bridging, "
            "QGroundControl mission planning, and a 7-waypoint autonomous "
            "mission validated in Gazebo simulation. Paralleled with a "
            "physical F450 quadcopter hardware build for flight testing."
        ),
        "tech_stack": [
            "PX4", "ROS 2 Humble", "Gazebo", "uXRCE-DDS",
            "QGroundControl", "C++", "Python", "F450 Hardware",
        ],
        "card_image": "images/projects/px4-sitl-autonomy-card.png",
        "banner_image": "images/projects/px4-sitl-autonomy-banner.png",
    },
    # ------------------------------------------------------------------
    # 3. Drone Attitude Monitor — MAVLink telemetry system
    # ------------------------------------------------------------------
    {
        "id": "drone-attitude-monitor",
        "title": "Drone Attitude Monitor",
        "category": "drone",
        "status": "complete",
        "featured": True,
        "repo": "drone-attitude-monitor",
        "path": None,  # lives at repo root — separate repo, no subfolder
        "short_description": (
            "Real-time 6-DOF attitude telemetry system built from scratch on "
            "an ESP32. Reads raw IMU data from an MPU6050, runs a Mahony AHRS "
            "filter at 100 Hz for stable roll/pitch/yaw estimation, and "
            "streams wirelessly to QGroundControl via MAVLink v2 over WiFi "
            "UDP — the same protocol used by ArduPilot and PX4 autopilots. "
            "Includes a browser-based dashboard with live WebSocket data and "
            "a full GPIO REST API for pin control."
        ),
        "tech_stack": [
            "ESP32", "C++", "MPU6050", "MAVLink v2",
            "Mahony AHRS", "QGroundControl", "WebSocket", "REST API",
        ],
        "card_image": "images/projects/drone-attitude-monitor-card.png",
        "banner_image": "images/projects/drone-attitude-monitor-banner.png",
    },
    # ------------------------------------------------------------------
    # 4. Aerial Manipulator — hexacopter + 3-DOF arm
    # ------------------------------------------------------------------
    {
        "id": "aerial-manipulator",
        "title": "Aerial Manipulator",
        "category": "drone",
        "status": "complete",
        "featured": True,
        "repo": "quadcopter-autonomy",
        "path": "projects/aerial_manipulator_path_following",
        "short_description": (
            "Hexacopter equipped with a 3-DOF robotic manipulator arm for "
            "in-flight anomaly detection and interaction. Features a deployed "
            "detection model and energy-optimal path-following control based "
            "on Carvajal et al. (2023), using null-space redundancy resolution "
            "to minimise actuator energy while tracking end-effector paths. "
            "Simulated in Gazebo with PX4 SITL integration."
        ),
        "tech_stack": [
            "ROS 2", "PX4 SITL", "Gazebo", "Python",
            "Null-Space Control", "Path Planning", "Computer Vision",
        ],
        "card_image": "images/projects/aerial-manipulator-card.png",
        "banner_image": "images/projects/aerial-manipulator-banner.png",
    },
    # ------------------------------------------------------------------
    # 5. NL-Drone-Agent — natural-language drone autonomy & simulation
    # ------------------------------------------------------------------
    {
        "id": "nl-drone-agent",
        "title": "NL-Drone-Agent",
        "category": "drone",
        "status": "complete",
        "featured": True,
        "repo": "quadcopter-autonomy",
        "path": "projects/nl-drone-agent",
        "short_description": (
            "Natural-language flight control for autonomous UAVs. Plain "
            "English commands pass through an LLM tool-calling layer, a "
            "deterministic safety validation layer with hard physical bounds, "
            "and a cascaded 6-DOF position and attitude controller before "
            "ever reaching the vehicle — the LLM proposes, the safety layer "
            "disposes. Features a swappable physics simulation backend "
            "between MuJoCo and a custom-built headless C++ 6-DOF physics "
            "engine (voyager-sim) bridged via pybind11 with zero changes to "
            "the language or safety stack, verified across full autonomous "
            "missions with sub-millimeter trajectory agreement."
        ),
        "tech_stack": [
            "Python", "C++", "MuJoCo", "pybind11",
            "LLM Tool-Calling", "6-DOF Control", "Safety Bounds",
        ],
        "card_image": "images/projects/nl-drone-agent-card.png",
        "banner_image": "images/projects/nl-drone-agent-banner.png",
    },
]


def get_all_projects() -> list[dict]:
    """Return all projects."""
    return PROJECTS


def get_drone_projects() -> list[dict]:
    """Return drone-category projects (featured first, then WIP)."""
    featured = [p for p in PROJECTS if p["category"] == "drone" and p["featured"]]
    wip = [p for p in PROJECTS if p["category"] == "drone" and not p["featured"]]
    return featured + wip


def get_project_by_id(project_id: str) -> dict | None:
    """Look up a single project by its slug id."""
    for p in PROJECTS:
        if p["id"] == project_id:
            return p
    return None
