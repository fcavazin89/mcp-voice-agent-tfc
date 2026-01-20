"""
Agent-S Bridge for MCP Voice Agent
Provides advanced GUI automation using Agent-S framework
"""

import sys
import json
import pyautogui
import io
import os
from PIL import Image

# Disable pyautogui failsafe for automation
pyautogui.FAILSAFE = False
pyautogui.PAUSE = 0.1

def take_screenshot():
    """Capture current screen"""
    screenshot = pyautogui.screenshot()
    buffered = io.BytesIO()
    screenshot.save(buffered, format="PNG")
    return buffered.getvalue()

def get_screen_size():
    """Get screen dimensions"""
    size = pyautogui.size()
    return {"width": size.width, "height": size.height}

def move_mouse(x, y):
    """Move mouse to coordinates"""
    pyautogui.moveTo(x, y, duration=0.2)
    return {"success": True, "message": f"Mouse moved to ({x}, {y})"}

def click(x=None, y=None, button='left', clicks=1):
    """Click at position"""
    if x is not None and y is not None:
        pyautogui.click(x, y, button=button, clicks=clicks)
    else:
        pyautogui.click(button=button, clicks=clicks)
    return {"success": True, "message": f"Clicked {button} button"}

def double_click(x=None, y=None):
    """Double click"""
    if x is not None and y is not None:
        pyautogui.doubleClick(x, y)
    else:
        pyautogui.doubleClick()
    return {"success": True, "message": "Double clicked"}

def right_click(x=None, y=None):
    """Right click"""
    if x is not None and y is not None:
        pyautogui.rightClick(x, y)
    else:
        pyautogui.rightClick()
    return {"success": True, "message": "Right clicked"}

def scroll(amount, x=None, y=None):
    """Scroll mouse wheel"""
    if x is not None and y is not None:
        pyautogui.scroll(amount, x, y)
    else:
        pyautogui.scroll(amount)
    return {"success": True, "message": f"Scrolled {amount}"}

def drag(start_x, start_y, end_x, end_y, duration=0.5):
    """Drag from one point to another"""
    pyautogui.moveTo(start_x, start_y)
    pyautogui.drag(end_x - start_x, end_y - start_y, duration=duration)
    return {"success": True, "message": f"Dragged from ({start_x}, {start_y}) to ({end_x}, {end_y})"}

def type_text(text, interval=0.02):
    """Type text"""
    pyautogui.typewrite(text, interval=interval)
    return {"success": True, "message": f"Typed: {text[:50]}..."}

def press_key(key):
    """Press a single key"""
    pyautogui.press(key)
    return {"success": True, "message": f"Pressed {key}"}

def hotkey(*keys):
    """Press hotkey combination"""
    pyautogui.hotkey(*keys)
    return {"success": True, "message": f"Pressed {'+'.join(keys)}"}

def get_mouse_position():
    """Get current mouse position"""
    pos = pyautogui.position()
    return {"x": pos.x, "y": pos.y}

def locate_on_screen(image_path, confidence=0.8):
    """Find image on screen"""
    try:
        location = pyautogui.locateOnScreen(image_path, confidence=confidence)
        if location:
            center = pyautogui.center(location)
            return {"found": True, "x": center.x, "y": center.y, "region": list(location)}
        return {"found": False}
    except Exception as e:
        return {"found": False, "error": str(e)}

def click_image(image_path, confidence=0.8):
    """Find and click on image"""
    try:
        location = pyautogui.locateCenterOnScreen(image_path, confidence=confidence)
        if location:
            pyautogui.click(location)
            return {"success": True, "x": location.x, "y": location.y}
        return {"success": False, "error": "Image not found"}
    except Exception as e:
        return {"success": False, "error": str(e)}

# Windows-specific functions
if sys.platform == 'win32':
    try:
        import pywinauto
        from pywinauto import Application, Desktop
        
        def list_windows():
            """List all open windows"""
            windows = []
            for win in Desktop(backend="uia").windows():
                try:
                    windows.append({
                        "title": win.window_text(),
                        "class": win.class_name(),
                        "handle": win.handle
                    })
                except:
                    pass
            return windows
        
        def focus_window(title):
            """Focus window by title"""
            try:
                app = Application(backend="uia").connect(title_re=f".*{title}.*")
                app.top_window().set_focus()
                return {"success": True, "message": f"Focused window: {title}"}
            except Exception as e:
                return {"success": False, "error": str(e)}
        
        def get_window_elements(title):
            """Get UI elements from window"""
            try:
                app = Application(backend="uia").connect(title_re=f".*{title}.*")
                window = app.top_window()
                elements = []
                for ctrl in window.descendants():
                    try:
                        elements.append({
                            "name": ctrl.window_text(),
                            "type": ctrl.friendly_class_name(),
                            "rect": ctrl.rectangle().mid_point()
                        })
                    except:
                        pass
                return elements[:50]  # Limit to 50 elements
            except Exception as e:
                return {"error": str(e)}
                
    except ImportError:
        pass

def main():
    """Main entry point for CLI usage"""
    if len(sys.argv) < 2:
        print(json.dumps({"error": "No command provided"}))
        return
    
    command = sys.argv[1]
    args = json.loads(sys.argv[2]) if len(sys.argv) > 2 else {}
    
    commands = {
        "screenshot": lambda: {"size": len(take_screenshot())},
        "screen_size": get_screen_size,
        "move": lambda: move_mouse(args.get("x"), args.get("y")),
        "click": lambda: click(args.get("x"), args.get("y"), args.get("button", "left"), args.get("clicks", 1)),
        "double_click": lambda: double_click(args.get("x"), args.get("y")),
        "right_click": lambda: right_click(args.get("x"), args.get("y")),
        "scroll": lambda: scroll(args.get("amount", 3), args.get("x"), args.get("y")),
        "drag": lambda: drag(args["start_x"], args["start_y"], args["end_x"], args["end_y"]),
        "type": lambda: type_text(args.get("text", "")),
        "press": lambda: press_key(args.get("key")),
        "hotkey": lambda: hotkey(*args.get("keys", [])),
        "position": get_mouse_position,
        "locate": lambda: locate_on_screen(args.get("image")),
        "click_image": lambda: click_image(args.get("image")),
        "list_windows": list_windows if 'list_windows' in dir() else lambda: {"error": "Not available"},
        "focus_window": lambda: focus_window(args.get("title")) if 'focus_window' in dir() else {"error": "Not available"},
    }
    
    if command in commands:
        result = commands[command]()
        print(json.dumps(result))
    else:
        print(json.dumps({"error": f"Unknown command: {command}"}))

if __name__ == "__main__":
    main()
