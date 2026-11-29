extends Node3D

const MOVES := ["rock", "paper", "scissors"]
const HAND_JOINT_COUNT := 26
const HAND_BONES := [
	[0, 1], [1, 2], [2, 3], [3, 4], [4, 5],
	[0, 6], [6, 7], [7, 8], [8, 9], [9, 10],
	[0, 11], [11, 12], [12, 13], [13, 14], [14, 15],
	[0, 16], [16, 17], [17, 18], [18, 19], [19, 20],
	[0, 21], [21, 22], [22, 23], [23, 24], [24, 25]
]

var xr_interface: XRInterface
var xr_origin: XROrigin3D
var head_camera: XRCamera3D
var hud_label: Label3D
var score_label: Label3D
var left_tracker: XRHandTracker
var right_tracker: XRHandTracker
var hand_visuals: Dictionary = {}
var previous_pinch := {"left": false, "right": false}
var previous_palm_y := {"left": 0.0, "right": 0.0}
var pump_cooldown := 0.0
var pump_count := 0
var round_state := "idle"
var countdown_left := 0.0
var show_left := 0.0
var player_score := 0
var cpu_score := 0
var ties := 0
var round_number := 0
var status_line := "PINCH THUMB + INDEX TO START"
var result_line := "YOUR HANDS ARE THE CONTROLLERS"
var rng := RandomNumberGenerator.new()

func _ready() -> void:
	rng.randomize()
	_build_world()
	_setup_xr()
	_build_hud()
	_build_hand_visual("left", Color(0.18, 0.88, 1.0))
	_build_hand_visual("right", Color(0.45, 1.0, 0.73))
	_refresh_hud()

func _setup_xr() -> void:
	xr_interface = XRServer.find_interface("OpenXR")
	var xr_ready := false
	if xr_interface:
		xr_ready = xr_interface.is_initialized()
		if not xr_ready:
			xr_ready = xr_interface.initialize()
	if xr_ready:
		get_viewport().use_xr = true
		status_line = "OPENXR READY • HAND TRACKING"
	else:
		status_line = "OPEN THIS APK ON YOUR QUEST HEADSET"
	xr_origin = XROrigin3D.new()
	xr_origin.name = "XROrigin3D"
	add_child(xr_origin)
	head_camera = XRCamera3D.new()
	head_camera.name = "XRCamera3D"
	head_camera.position = Vector3(0, 1.65, 0) if not xr_ready else Vector3.ZERO
	head_camera.current = true
	xr_origin.add_child(head_camera)

func _build_world() -> void:
	var world := WorldEnvironment.new()
	var env := Environment.new()
	env.background_mode = Environment.BG_COLOR
	env.background_color = Color(0.006, 0.015, 0.032)
	env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = Color(0.20, 0.42, 0.58)
	env.ambient_light_energy = 0.7
	world.environment = env
	add_child(world)

	var light := DirectionalLight3D.new()
	light.rotation_degrees = Vector3(-48, -28, 0)
	light.light_energy = 1.15
	add_child(light)

	var floor := MeshInstance3D.new()
	var floor_mesh := PlaneMesh.new()
	floor_mesh.size = Vector2(30, 30)
	floor.mesh = floor_mesh
	floor.position.y = 0.0
	floor.material_override = _material(Color(0.012, 0.035, 0.058), Color(0.0, 0.20, 0.34), 0.22)
	add_child(floor)

	for i in range(3):
		var ring := MeshInstance3D.new()
		var ring_mesh := TorusMesh.new()
		ring_mesh.inner_radius = 3.55 + float(i) * 0.16
		ring_mesh.outer_radius = 3.59 + float(i) * 0.16
		ring_mesh.rings = 8
		ring_mesh.ring_segments = 72
		ring.mesh = ring_mesh
		ring.position = Vector3(0, 0.10 + float(i) * 0.012, -2.0)
		ring.material_override = _material(Color(0.03, 0.32, 0.48), Color(0.0, 0.72, 1.0), 2.0 - float(i) * 0.35)
		add_child(ring)

	var center_pad := MeshInstance3D.new()
	var pad_mesh := CylinderMesh.new()
	pad_mesh.top_radius = 2.1
	pad_mesh.bottom_radius = 2.1
	pad_mesh.height = 0.12
	pad_mesh.radial_segments = 64
	center_pad.mesh = pad_mesh
	center_pad.position = Vector3(0, 0.06, -2.0)
	center_pad.material_override = _material(Color(0.018, 0.07, 0.11), Color(0.0, 0.25, 0.42), 0.7)
	add_child(center_pad)

	_build_opponent()
	_build_arena_lights()

func _build_opponent() -> void:
	var bot := Node3D.new()
	bot.name = "ArenaOpponent"
	bot.position = Vector3(0, 0.12, -3.0)
	add_child(bot)
	_add_sphere(bot, Vector3(0, 1.55, 0), Vector3(0.43, 0.43, 0.43), Color(0.08, 0.28, 0.42), Color(0.0, 0.75, 1.0), 1.1)
	_add_capsule(bot, Vector3(0, 0.72, 0), 0.43, 0.72, Color(0.035, 0.13, 0.21), Color(0.0, 0.55, 0.85))
	_add_sphere(bot, Vector3(-0.15, 1.60, -0.36), Vector3(0.075, 0.09, 0.04), Color(0.4, 1.0, 1.0), Color(0.2, 1.0, 1.0), 3.0)
	_add_sphere(bot, Vector3(0.15, 1.60, -0.36), Vector3(0.075, 0.09, 0.04), Color(0.4, 1.0, 1.0), Color(0.2, 1.0, 1.0), 3.0)
	_add_cylinder(bot, Vector3(-0.53, 0.88, 0), 0.11, 0.76, Color(0.05, 0.22, 0.34), Color(0.0, 0.6, 0.9))
	_add_cylinder(bot, Vector3(0.53, 0.88, 0), 0.11, 0.76, Color(0.05, 0.22, 0.34), Color(0.0, 0.6, 0.9))
	var title := Label3D.new()
	title.text = "ARENA BOT"
	title.font_size = 34
	title.pixel_size = 0.004
	title.position = Vector3(0, 2.15, -0.1)
	title.modulate = Color(0.45, 0.93, 1.0)
	title.outline_size = 8
	bot.add_child(title)

func _build_arena_lights() -> void:
	for i in range(8):
		var angle := TAU * float(i) / 8.0
		var pillar := MeshInstance3D.new()
		var mesh := CylinderMesh.new()
		mesh.top_radius = 0.055
		mesh.bottom_radius = 0.09
		mesh.height = 2.2
		pillar.mesh = mesh
		pillar.position = Vector3(cos(angle) * 4.0, 1.1, -2.0 + sin(angle) * 4.0)
		pillar.material_override = _material(Color(0.04, 0.22, 0.31), Color(0.0, 0.55, 0.85), 1.4)
		add_child(pillar)

func _build_hud() -> void:
	if not head_camera:
		return
	score_label = Label3D.new()
	score_label.name = "ScoreHUD"
	score_label.font_size = 34
	score_label.pixel_size = 0.0018
	score_label.position = Vector3(0, 0.34, -1.55)
	score_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	score_label.modulate = Color(0.55, 0.95, 1.0)
	score_label.outline_size = 8
	head_camera.add_child(score_label)

	hud_label = Label3D.new()
	hud_label.name = "GameHUD"
	hud_label.font_size = 30
	hud_label.pixel_size = 0.0018
	hud_label.position = Vector3(0, -0.12, -1.55)
	hud_label.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	hud_label.modulate = Color(0.92, 0.98, 1.0)
	hud_label.outline_size = 8
	head_camera.add_child(hud_label)

func _build_hand_visual(side: String, glow: Color) -> void:
	var root := Node3D.new()
	root.name = side.capitalize() + "TrackedHand"
	xr_origin.add_child(root)
	var joint_nodes: Array[MeshInstance3D] = []
	var joint_material := _material(glow, glow, 1.8)
	for i in range(HAND_JOINT_COUNT):
		var joint := MeshInstance3D.new()
		var sphere := SphereMesh.new()
		sphere.radius = 0.012
		sphere.height = 0.024
		sphere.radial_segments = 8
		sphere.rings = 6
		joint.mesh = sphere
		joint.material_override = joint_material
		root.add_child(joint)
		joint_nodes.append(joint)
	var palm_mesh := MeshInstance3D.new()
	var palm_shape := SphereMesh.new()
	palm_shape.radius = 0.5
	palm_shape.height = 1.0
	palm_shape.radial_segments = 16
	palm_shape.rings = 8
	palm_mesh.mesh = palm_shape
	palm_mesh.scale = Vector3(0.12, 0.045, 0.15)
	var palm_material := _material(Color(glow.r, glow.g, glow.b, 0.32), glow, 1.5)
	palm_material.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	palm_mesh.material_override = palm_material
	root.add_child(palm_mesh)
	var bone_nodes: Array[MeshInstance3D] = []
	var bone_material := _material(glow.darkened(0.18), glow, 1.2)
	for pair in HAND_BONES:
		var bone := MeshInstance3D.new()
		var cylinder := CylinderMesh.new()
		cylinder.top_radius = 0.014
		cylinder.bottom_radius = 0.018
		cylinder.height = 1.0
		cylinder.radial_segments = 7
		bone.mesh = cylinder
		bone.material_override = bone_material
		root.add_child(bone)
		bone_nodes.append(bone)
	hand_visuals[side] = {"root": root, "joints": joint_nodes, "bones": bone_nodes, "palm": palm_mesh}

func _process(delta: float) -> void:
	_update_hand("left", delta)
	_update_hand("right", delta)
	if pump_cooldown > 0.0:
		pump_cooldown -= delta
	if round_state == "countdown":
		countdown_left -= delta
		if countdown_left > 0.0:
			status_line = "PUMP YOUR HAND  •  " + str(int(ceil(countdown_left)))
		else:
			round_state = "show"
			show_left = 0.62
			status_line = "SHOW YOUR MOVE!"
	elif round_state == "show":
		show_left -= delta
		if show_left <= 0.0:
			_resolve_round()
	if Input.is_action_just_pressed("ui_accept"):
		_start_round()
	_refresh_hud()

func _update_hand(side: String, delta: float) -> void:
	var tracker := XRServer.get_tracker("/user/hand_tracker/" + side) as XRHandTracker
	if side == "left":
		left_tracker = tracker
	else:
		right_tracker = tracker
	var visual: Dictionary = hand_visuals[side]
	var root: Node3D = visual["root"]
	if tracker == null or not tracker.has_tracking_data:
		root.visible = false
		previous_pinch[side] = false
		return
	root.visible = true
	var joint_nodes: Array = visual["joints"]
	var positions: Array[Vector3] = []
	for j in range(HAND_JOINT_COUNT):
		var joint_transform: Transform3D = tracker.get_hand_joint_transform(j)
		var point: Vector3 = joint_transform.origin
		positions.append(point)
		joint_nodes[j].position = point
		var radius := tracker.get_hand_joint_radius(j)
		var size := clampf(radius * 1.45, 0.006, 0.022)
		joint_nodes[j].scale = Vector3.ONE * size / 0.012
	var palm_mesh: MeshInstance3D = visual["palm"]
	palm_mesh.transform = tracker.get_hand_joint_transform(0)
	palm_mesh.scale = Vector3(0.12, 0.045, 0.15)
	var bone_nodes: Array = visual["bones"]
	for i in range(HAND_BONES.size()):
		var a: Vector3 = positions[HAND_BONES[i][0]]
		var b: Vector3 = positions[HAND_BONES[i][1]]
		var direction := b - a
		var bone: MeshInstance3D = bone_nodes[i]
		bone.position = (a + b) * 0.5
		if direction.length() > 0.0001:
			bone.quaternion = Quaternion(Vector3.UP, direction.normalized())
			bone.scale = Vector3(1.0, direction.length(), 1.0)
	var palm_y := positions[0].y
	if round_state == "countdown" and pump_cooldown <= 0.0:
		if absf(palm_y - previous_palm_y[side]) > 0.075:
			pump_count += 1
			pump_cooldown = 0.28
	previous_palm_y[side] = palm_y
	var pinch_now := positions[5].distance_to(positions[10]) < 0.026
	if pinch_now and not previous_pinch[side] and round_state == "idle":
		_start_round()
	previous_pinch[side] = pinch_now

func _start_round() -> void:
	if round_state != "idle":
		return
	if not _has_tracked_hand():
		status_line = "SHOW YOUR HANDS TO THE HEADSET CAMERAS"
		return
	round_state = "countdown"
	countdown_left = 3.0
	pump_count = 0
	pump_cooldown = 0.0
	round_number += 1
	result_line = "GET READY — PUMP UP AND DOWN"
	status_line = "3"

func _has_tracked_hand() -> bool:
	return (left_tracker != null and left_tracker.has_tracking_data) or (right_tracker != null and right_tracker.has_tracking_data)

func _active_hand() -> XRHandTracker:
	if right_tracker != null and right_tracker.has_tracking_data:
		return right_tracker
	if left_tracker != null and left_tracker.has_tracking_data:
		return left_tracker
	return null

func _classify_hand(tracker: XRHandTracker) -> String:
	if tracker == null or not tracker.has_tracking_data:
		return "unknown"
	var palm: Vector3 = tracker.get_hand_joint_transform(0).origin
	var index_tip: Vector3 = tracker.get_hand_joint_transform(10).origin
	var middle_tip: Vector3 = tracker.get_hand_joint_transform(15).origin
	var ring_tip: Vector3 = tracker.get_hand_joint_transform(20).origin
	var pinky_tip: Vector3 = tracker.get_hand_joint_transform(25).origin
	var index_base: Vector3 = tracker.get_hand_joint_transform(7).origin
	var middle_base: Vector3 = tracker.get_hand_joint_transform(12).origin
	var ring_base: Vector3 = tracker.get_hand_joint_transform(17).origin
	var pinky_base: Vector3 = tracker.get_hand_joint_transform(22).origin
	var index_up := palm.distance_to(index_tip) > palm.distance_to(index_base) * 1.18
	var middle_up := palm.distance_to(middle_tip) > palm.distance_to(middle_base) * 1.18
	var ring_up := palm.distance_to(ring_tip) > palm.distance_to(ring_base) * 1.18
	var pinky_up := palm.distance_to(pinky_tip) > palm.distance_to(pinky_base) * 1.18
	var extended := int(index_up) + int(middle_up) + int(ring_up) + int(pinky_up)
	if extended >= 4:
		return "paper"
	if index_up and middle_up and not ring_up and not pinky_up:
		return "scissors"
	if extended <= 1:
		return "rock"
	return "unknown"

func _resolve_round() -> void:
	var player_move := _classify_hand(_active_hand())
	if player_move == "unknown":
		round_state = "idle"
		status_line = "MOVE NOT CLEAR — PINCH TO TRY AGAIN"
		result_line = "MAKE A FIST, OPEN PALM, OR TWO FINGERS"
		return
	var cpu_move: String = MOVES[rng.randi_range(0, 2)]
	var outcome := "TIE"
	if player_move == cpu_move:
		ties += 1
	elif (player_move == "rock" and cpu_move == "scissors") or (player_move == "paper" and cpu_move == "rock") or (player_move == "scissors" and cpu_move == "paper"):
		player_score += 1
		outcome = "YOU WIN!"
	else:
		cpu_score += 1
		outcome = "BOT WINS!"
	result_line = "YOU: " + player_move.to_upper() + "     BOT: " + cpu_move.to_upper() + "\n" + outcome + "   •   PUMPS: " + str(pump_count)
	status_line = "PINCH TO PLAY THE NEXT ROUND"
	round_state = "idle"

func _refresh_hud() -> void:
	if score_label:
		score_label.text = "YOU  " + str(player_score) + "     " + str(ties) + "     " + str(cpu_score) + "  BOT\nWINS                 TIES              WINS"
	if hud_label:
		hud_label.text = "STONE  •  PAPER  •  SCISSORS\n" + status_line + "\n" + result_line + "\n\nPINCH THUMB + INDEX TO START"

func _material(color: Color, glow: Color, energy: float) -> StandardMaterial3D:
	var mat := StandardMaterial3D.new()
	mat.albedo_color = color
	mat.metallic = 0.48
	mat.roughness = 0.26
	mat.emission_enabled = true
	mat.emission = glow
	mat.emission_energy_multiplier = energy
	return mat

func _add_sphere(parent: Node3D, pos: Vector3, scale_value: Vector3, color: Color, glow: Color, energy: float) -> void:
	var node := MeshInstance3D.new()
	var mesh := SphereMesh.new()
	mesh.radius = 0.5
	mesh.height = 1.0
	mesh.radial_segments = 24
	mesh.rings = 12
	node.mesh = mesh
	node.position = pos
	node.scale = scale_value
	node.material_override = _material(color, glow, energy)
	parent.add_child(node)

func _add_capsule(parent: Node3D, pos: Vector3, radius: float, height: float, color: Color, glow: Color) -> void:
	var node := MeshInstance3D.new()
	var mesh := CapsuleMesh.new()
	mesh.radius = radius
	mesh.height = height
	node.mesh = mesh
	node.position = pos
	node.material_override = _material(color, glow, 0.9)
	parent.add_child(node)

func _add_cylinder(parent: Node3D, pos: Vector3, radius: float, height: float, color: Color, glow: Color) -> void:
	var node := MeshInstance3D.new()
	var mesh := CylinderMesh.new()
	mesh.top_radius = radius
	mesh.bottom_radius = radius
	mesh.height = height
	node.mesh = mesh
	node.position = pos
	node.material_override = _material(color, glow, 0.8)
	parent.add_child(node)
