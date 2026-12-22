import React, { useEffect } from 'react';
import { GameWorld } from './game/GameWorld';
import { useGameStore } from './stores/useGameStore';
import { vehicleControlEngine } from './engine/VehicleControlEngine';
import { cameraControlEngine } from './vision/CameraControlEngine';
import { MainMenuScreen } from './screens/MainMenuScreen';
import { GameplayHUD } from './screens/GameplayHUD';
import { CameraControlStudio } from './screens/CameraControlStudio';
import { BookCalibrationScreen } from './screens/BookCalibrationScreen';
import { HandCalibrationScreen } from './screens/HandCalibrationScreen';
import { GarageScreen } from './screens/GarageScreen';
import { SettingsScreen } from './screens/SettingsScreen';

export const App: React.FC = () => {
  const screen = useGameStore((s) => s.screen);

  useEffect(() => {
    void vehicleControlEngine.initializeVisionPipeline();
    void cameraControlEngine.enumerateCameras();

    return () => {
      vehicleControlEngine.dispose();
      cameraControlEngine.stopCamera();
    };
  }, []);

  return (
    <div className="relative w-full h-full overflow-hidden bg-slate-950">
      {/* Persistent 3D Open-World Coastal City */}
      <GameWorld />

      {/* Screen & HUD Overlays */}
      {screen === 'main_menu' && <MainMenuScreen />}
      {screen === 'gameplay' && <GameplayHUD />}
      {screen === 'studio' && <CameraControlStudio />}
      {screen === 'book_calibration' && <BookCalibrationScreen />}
      {screen === 'hand_calibration' && <HandCalibrationScreen />}
      {screen === 'garage' && <GarageScreen />}
      {screen === 'settings' && <SettingsScreen />}
    </div>
  );
};

export default App;
