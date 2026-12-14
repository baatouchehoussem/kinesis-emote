from setuptools import find_packages, setup

package_name = 'kinesis_emote_bridge'

setup(
    name=package_name,
    version='0.1.0',
    packages=find_packages(exclude=['test']),
    data_files=[
        ('share/ament_index/resource_index/packages',
            ['resource/' + package_name]),
        ('share/' + package_name, ['package.xml']),
    ],
    install_requires=['setuptools'],
    zip_safe=True,
    maintainer='baatouchehoussem',
    maintainer_email='houssem@baatouche.com',
    description='Kinesis-Emote ROS 2 Bridge Node',
    license='MIT',
    tests_require=['pytest'],
    entry_points={
        'console_scripts': [
            'kinesis_emote_bridge = kinesis_emote_bridge.kinesis_emote_bridge:main',
        ],
    },
)