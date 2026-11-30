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
        "domain": "Airframe & Propulsion Engineering",
        "filter_group": "hardware",
        "year": "2026",
        "role": "Lead Airframe & Propulsion Engineer",
        "category": "drone",
        "status": "complete",
        "featured": True,
        "repo": "quadcopter-autonomy",
        "path": "projects/heavy-lift-uav",
        "short_description": (
            "First-principles airframe architecture for a battery-electric heavy-lift "
            "hexacopter engineered for a 10 kg payload across a 60 km round-trip envelope. "
            "Encompasses iterative mass-budget convergence, Blade Element Momentum (BEM) "
            "rotor aerodynamics, finite-element structural verification under asymmetric "
            "motor-out recovery loads, parametric FreeCAD geometry, KiCad power schematics, "
            "and a three-tier energy study anchored on the Leolus Energy Nexfly (350 Wh/kg) "
            "semi-solid-state cell."
        ),
        "highlights": [
            {"label": "Payload Capacity", "value": "10 kg"},
            {"label": "Mission Envelope", "value": "60 km"},
            {"label": "Specific Energy", "value": "350 Wh/kg"},
        ],
        "tech_stack": [
            "Python", "FreeCAD", "KiCad", "BEM Simulation",
            "FEA", "CAD/CAM", "Propulsion Sizing",
        ],
        "card_image": "images/projects/heavy-lift-hexacopter-card.png",
        "banner_image": "images/projects/heavy-lift-hexacopter-banner.png",
    },
    # ------------------------------------------------------------------
    # 2. NL-Drone-Agent — natural-language drone autonomy & simulation
    # ------------------------------------------------------------------
    {
        "id": "nl-drone-agent",
        "title": "NL-Drone-Agent",
        "domain": "Cognitive Autonomy & Physics Simulation",
        "filter_group": "simulation",
        "year": "2026",
        "role": "Autonomy Systems Architect",
        "category": "drone",
        "status": "complete",
        "featured": True,
        "repo": "quadcopter-autonomy",
        "path": "projects/nl-drone-agent",
        "short_description": (
            "Deterministic natural-language flight architecture for autonomous UAVs. "
            "High-level intent flows through an LLM tool-calling interface, a hard-bounded "
            "safety verification gate, and a cascaded 6-DOF position and attitude controller — "
            "enforcing strict separation where the model proposes and deterministic physics "
            "disposes. Engineered with a backend-agnostic simulation layer bridging MuJoCo "
            "and a custom headless C++ 6-DOF engine (voyager-sim) via pybind11, validated "
            "to sub-millimeter trajectory agreement."
        ),
        "highlights": [
            {"label": "Trajectory Parity", "value": "< 1 mm"},
            {"label": "Physics Backends", "value": "MuJoCo / C++"},
            {"label": "Safety Envelope", "value": "Deterministic"},
        ],
        "tech_stack": [
            "Python", "C++", "MuJoCo", "pybind11",
            "LLM Tool-Calling", "6-DOF Control", "Safety Bounds",
        ],
        "card_image": "images/projects/nl-drone-agent-card.png",
        "banner_image": "images/projects/nl-drone-agent-banner.png",
    },
    # ------------------------------------------------------------------
    # 3. PX4 SITL + ROS 2 Autonomy Stack — software & flight stack
    # ------------------------------------------------------------------
    {
        "id": "px4-sitl-autonomy",
        "title": "PX4 SITL + ROS 2 Autonomy Stack",
        "domain": "Flight Middleware & Autonomous Navigation",
        "filter_group": "autonomy",
        "year": "2025",
        "role": "Flight Software Engineer",
        "category": "drone",
        "status": "complete",
        "featured": True,
        "repo": "quadcopter-autonomy",
        "path": None,  # repo-root README covers this project
        "short_description": (
            "End-to-end autonomous flight stack uniting PX4 SITL with ROS 2 Humble over "
            "a low-latency uXRCE-DDS transport bridge. Integrates QGroundControl mission "
            "orchestration and a closed-loop 7-waypoint autonomous profile verified in "
            "Gazebo simulation, developed in tandem with a physical F450 quadcopter "
            "testbed for real-world flight validation."
        ),
        "highlights": [
            {"label": "Transport Bridge", "value": "uXRCE-DDS"},
            {"label": "Autonomous Profile", "value": "7 Waypoints"},
            {"label": "Validation Platform", "value": "F450 + SITL"},
        ],
        "tech_stack": [
            "PX4", "ROS 2 Humble", "Gazebo", "uXRCE-DDS",
            "QGroundControl", "C++", "Python", "F450 Hardware",
        ],
        "card_image": "images/projects/px4-sitl-autonomy-card.png",
        "banner_image": "images/projects/px4-sitl-autonomy-banner.png",
    },
    # ------------------------------------------------------------------
    # 4. Drone Attitude Monitor — MAVLink telemetry system
    # ------------------------------------------------------------------
    {
        "id": "drone-attitude-monitor",
        "title": "Drone Attitude Monitor",
        "domain": "Embedded Avionics & Telemetry",
        "filter_group": "hardware",
        "year": "2025",
        "role": "Embedded Firmware Engineer",
        "category": "drone",
        "status": "complete",
        "featured": True,
        "repo": "drone-attitude-monitor",
        "path": None,  # lives at repo root — separate repo, no subfolder
        "short_description": (
            "Bare-metal 6-DOF attitude estimation and telemetry unit built from the "
            "ground up on an ESP32. Samples raw MPU6050 inertial measurements through "
            "a 100 Hz Mahony AHRS filter for drift-resistant orientation tracking, "
            "streaming directly to QGroundControl via MAVLink v2 over WiFi UDP alongside "
            "a live WebSocket diagnostic interface and GPIO REST control surface."
        ),
        "highlights": [
            {"label": "Estimation Rate", "value": "100 Hz AHRS"},
            {"label": "Telemetry Link", "value": "MAVLink v2"},
            {"label": "Hardware Core", "value": "ESP32 + IMU"},
        ],
        "tech_stack": [
            "ESP32", "C++", "MPU6050", "MAVLink v2",
            "Mahony AHRS", "QGroundControl", "WebSocket", "REST API",
        ],
        "card_image": "images/projects/drone-attitude-monitor-card.png",
        "banner_image": "images/projects/drone-attitude-monitor-banner.png",
    },
    # ------------------------------------------------------------------
    # 5. Aerial Manipulator — hexacopter + 3-DOF arm
    # ------------------------------------------------------------------
    {
        "id": "aerial-manipulator",
        "title": "Aerial Manipulator",
        "domain": "Coupled Control & Aerial Manipulation",
        "filter_group": "autonomy",
        "year": "2025",
        "role": "Controls & Robotics Researcher",
        "category": "drone",
        "status": "complete",
        "featured": True,
        "repo": "quadcopter-autonomy",
        "path": "projects/aerial_manipulator_path_following",
        "short_description": (
            "Coupled hexacopter and 3-DOF robotic manipulator platform engineered for "
            "in-flight visual inspection and physical interaction. Combines a deployed "
            "anomaly-detection pipeline with energy-optimal path-following control "
            "(Carvajal et al., 2023), leveraging null-space redundancy resolution to "
            "minimize actuator effort while maintaining end-effector trajectory accuracy "
            "in Gazebo and PX4 SITL."
        ),
        "highlights": [
            {"label": "End-Effector", "value": "3-DOF Arm"},
            {"label": "Control Synthesis", "value": "Null-Space"},
            {"label": "Simulation Suite", "value": "Gazebo + PX4"},
        ],
        "tech_stack": [
            "ROS 2", "PX4 SITL", "Gazebo", "Python",
            "Null-Space Control", "Path Planning", "Computer Vision",
        ],
        "card_image": "images/projects/aerial-manipulator-card.png",
        "banner_image": "images/projects/aerial-manipulator-banner.png",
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


def get_adjacent_projects(project_id: str) -> tuple[dict | None, dict | None]:
    """Return (previous_project, next_project) in portfolio order."""
    ordered = get_drone_projects()
    for idx, proj in enumerate(ordered):
        if proj["id"] == project_id:
            prev_proj = ordered[idx - 1] if idx > 0 else None
            next_proj = ordered[idx + 1] if idx < len(ordered) - 1 else None
            return prev_proj, next_proj
    return None, None
