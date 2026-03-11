# 3D Drone Animation with LoRa and ESP32

An interactive 3D drone search and rescue simulation featuring LoRa communication and ESP32 integration.

## Features

- **3D Visualization**: Real-time 3D drone animation using Three.js
- **Flight Controls**: Take off, land, hover, and directional movement
- **Search Patterns**: Spiral and grid search algorithms
- **LoRa Communication**: Simulated long-range communication module
- **ESP32 Integration**: Virtual ESP32 processor with LED indicators
- **Thermal Camera**: Simulated thermal imaging for person detection
- **Interactive Controls**: Web-based control panel with real-time status updates

## Technologies Used

- **Three.js**: 3D graphics and animation
- **HTML5 Canvas**: WebGL rendering
- **JavaScript ES6+**: Modern JavaScript features
- **CSS3**: Responsive design and animations

## Getting Started

1. Clone this repository
2. Open `index.html` in a modern web browser
3. Use the control panel to operate the drone

## Controls

### Flight Operations
- **Take Off**: Launch the drone to default altitude
- **Land**: Safely land the drone
- **Hover**: Maintain current position
- **Start Search**: Begin automated search pattern

### Movement
- **Forward/Backward**: Move along Y-axis
- **Left/Right**: Move along X-axis
- **Rotate Left/Right**: Yaw rotation

### Search Patterns
- **Spiral Search**: Expanding spiral pattern
- **Grid Search**: Systematic grid coverage

## Status Indicators

- **LoRa Module**: Communication status
- **ESP32 Processor**: Processing activity
- **Thermal Camera**: Sensor status
- **Signal Strength**: Connection quality
- **Altitude**: Current height above ground
- **Battery**: Remaining power percentage
- **Search Status**: Current operation state
- **Persons Found**: Detection count

## Project Structure

```
drone-animation/
├── index.html              # Main HTML file with UI
├── drone-animation.js      # Core animation and logic
└── README.md              # Project documentation
```

## Browser Compatibility

- Chrome 60+
- Firefox 55+
- Safari 12+
- Edge 79+

## License

This project is open source and available under the [MIT License](LICENSE).

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Submit a pull request

---

**Note**: This is a simulation project for demonstration purposes. The LoRa and ESP32 components are virtual representations for educational visualization.
